import { vipInfo } from '../assets/scripts/online/vip';
import { farmLevel } from '../assets/scripts/online/farm';
import { hallLimit, hallSize, hallRanks, type HallPage, type HallMetric } from '../assets/scripts/online/hall';
import { stats, upgradeProfile } from '../assets/scripts/online/progression';
import { catalogFor, fields, check, amount } from './catalog';
import { publicPlayer } from './relations';
import type { Store } from './store';

export function recordDuel(store:Store, match:string, user:string, won:boolean) {
  store.db.prepare(`INSERT INTO duel_records(user_id,match_id,won) VALUES(?,?,?)
    ON CONFLICT(user_id,match_id) DO NOTHING`).run(user,match,Number(won));
}

// Never rehydrate the whole server for each page. Only changed saves (and
// changes to the server weapon templates) need a fresh combat calculation.
function refreshScores(store:Store, catalog:ReturnType<typeof catalogFor>) {
  const db=store.db;
  const stale=db.prepare(`SELECT u.id,u.profile FROM users u LEFT JOIN hall_scores h ON h.user_id=u.id
    WHERE h.user_id IS NULL OR h.revision<>?`);
  const save=db.prepare(`INSERT OR REPLACE INTO hall_scores(user_id,revision,power,level,xp,vip) VALUES(?,?,?,?,?,?)`);
  for(const row of stale.iterate(catalog.data.revision)) {
    const p=upgradeProfile(JSON.parse(String(row.profile)));
    p.tuning=catalog.tuning;
    save.run(row.id!,catalog.data.revision,stats(p).power,p.level,p.xp,vipInfo(p).level);
  }
}

// No user text is interpolated into SQL. rowid breaks exact ties by registration order.
const order:Record<HallMetric,string>={
  power:'h.power DESC', level:'h.level DESC,h.xp DESC', vip:'h.vip DESC',
  win:'1.0*d.wins/d.games DESC,d.games DESC', farm:"coalesce(json_extract(f.body,'$.xp'),0) DESC",
};

export function hallPage(store:Store,id:string,input:{metric?:unknown;page?:unknown}):HallPage {
  check(fields(input,['metric','page']) && typeof input.metric==='string' && Object.prototype.hasOwnProperty.call(hallRanks,input.metric)
    && amount(input.page,hallLimit/hallSize),'榜单或页码无效');
  const metric=input.metric as HallMetric, page=input.page as number;
  const start=(page-1)*hallSize;
  return store.transaction(()=>{
    const catalog=catalogFor(store);
    refreshScores(store,catalog);
    if(metric==='vip') {
      // Midnight growth and expiry do not require a profile write.
      const now=Date.now(), update=store.db.prepare('UPDATE hall_scores SET vip=? WHERE user_id=?');
      const states=store.db.prepare(`SELECT u.id,h.vip,json_extract(u.profile,'$.vip') state
        FROM users u JOIN hall_scores h ON h.user_id=u.id WHERE state IS NOT NULL OR h.vip>0`);
      for(const row of states.all()) {
        const level=row.state?vipInfo({vip:JSON.parse(String(row.state))},now).level:0;
        if(row.vip!==level) update.run(level,row.id!);
      }
    }
    const sort=order[metric]+',u.rowid';
    // Count only the top 100. Read the full public profiles for this page alone.
    const sql=`WITH leaders AS (
      SELECT u.id,h.level,h.power,h.vip,row_number() OVER(ORDER BY ${sort}) AS place,
        ${metric==='farm'?"coalesce(json_extract(f.body,'$.xp'),0)":'0'} AS farm_xp,
        ${metric==='win'?'d.wins,d.games':'0 wins,0 games'}
      FROM hall_scores h JOIN users u ON h.user_id=u.id
      ${metric==='farm'?'LEFT JOIN farms f ON f.user_id=u.id':''}
      ${metric==='win'?'JOIN (SELECT user_id,count(*) games,sum(won) wins FROM duel_records GROUP BY user_id) d ON d.user_id=u.id':''}
      ORDER BY ${sort} LIMIT :cap
    ), summary AS (
      SELECT count(*) total, max(CASE WHEN id=:self THEN place END) mine FROM leaders
    ), current_page AS (
      SELECT * FROM leaders ORDER BY place LIMIT :size OFFSET :start
    )
    SELECT summary.*,r.*,u.name,u.profile,p.last_seen,s.expires_at FROM summary
      LEFT JOIN current_page r ON true LEFT JOIN users u ON u.id=r.id
      LEFT JOIN social_presence p ON p.user_id=r.id LEFT JOIN sessions s ON s.user_id=r.id
      ORDER BY r.place`;
    const result=store.db.prepare(sql).all({cap:hallLimit,size:hallSize,start,self:id});
    const {total,mine}=result[0]!;
    const rows=result.filter(r=>r.id!=null).map(r=>{
      const player=publicPlayer(r,catalog.tuning,true);
      const wins=Number(r.wins), games=Number(r.games);
      const value=metric==='farm'?farmLevel(Number(r.farm_xp)):metric==='win'?wins/games:Number(r[metric]);
      return {...player,rank:Number(r.place),value,wins,games};
    });
    return {metric,page,total:Number(total),mine:mine==null?null:Number(mine),rows};
  });
}
