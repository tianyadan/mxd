import {giftable,type StockRow} from '../assets/scripts/online/market';
import {type Stage,ink} from './ui';
import type {Session} from './session';
import {panel,pager} from './lobby';

export function mail(u:Stage,g:Session){
  if(g.tab===1)return g.draft.compose(u,g);
  const letters=g.social?.mail??[];
  panel(u,g,'我的邮箱');
  g.page=Math.min(g.page,Math.max(0,Math.ceil(letters.length/5)-1));
  const list=letters.slice(g.page*5,g.page*5+5);
  list.forEach((l,i)=>{
    const y=179+i*80;
    u.rect(116,y,417,69,i===g.pick?'#ffde8e':'#fff8df',15,'#efb960',2);
    u.text((l.read?'':'●  ')+l.subject,325,y+34,22,ink,385);
    u.hit(116,y,417,69,()=>{g.pick=i;if(!l.read)g.letter({type:'read',id:l.id});},l.subject);
  });
  pager(u,g,letters.length,5,329);
  u.rect(555,177,597,397,'#fff7dc',22,'#ddae64');
  const l=list[g.pick];
  if(l){
    u.text(l.sender+'    ·    '+l.subject,853,215,25,ink,546);
    const rows=l.body.match(/[\s\S]{1,23}/gu)??[];
    rows.slice(0,6).forEach((line,i)=>u.text(line,853,268+i*32,21,'#85512b',523));
    u.text(l.attachments.map(a=>(g.market?.items.find(v=>v.key===a.key)?.name||a.key)+' ×'+a.count).join('  '),851,472,20,'#9b571e',538);
    u.button(l.claimed?'已领取':'领取附件',617,502,230,56,l.claimed||!l.attachments.length?undefined:
      ()=>g.letter({type:'claim',id:l.id}),'teal',22);
    u.button('删除',883,502,194,56,()=>g.ask('删除邮件','确定删除这封邮件？',()=>{g.pick=0;g.page=0;g.letter({type:'delete',id:l.id});}),'cream',22);
  }else u.text('暂时没有邮件',854,373,30);
  u.button('写信',593,593,246,61,()=>{
    if(!g.social?.friends.length)return g.toast('请先添加一位好友');
    g.tab=1;g.page=g.pick=0;
  },'teal');
  u.button('一键领取',861,593,262,61,letters.some(v=>!v.claimed&&v.attachments.length)?()=>g.letter({type:'claimAll'}):undefined);
}

type Gift=Pick<StockRow,'key'|'count'|'slot'>;
export type Delivery={id:string;subject:string;body:string;profileKey:string;attachments:Gift[]};
const rowId=({key,slot}:Gift)=>key+'@'+(slot??'');

export class MailDraft {
  delivery?:{content:string;nonce:string};
  private recipient='';
  private subject='';
  private body='';
  private gifts=new Map<string,number>();

  compose(u:Stage,g:Session){
    const friends=g.social!.friends;
    const i=friends.findIndex(f=>f.id===this.recipient);
    const receiver=friends[i];
    const pick=(delta:number)=>{
      const offset=i<0?0:i+delta;
      this.recipient=friends[(offset+friends.length)%friends.length]?.id??'';
    };
    panel(u,g,'写信',()=>g.show('mail'));
    u.rect(119,177,462,464,'#fff9e7',21,'#e9b673');
    u.text('收件好友',347,206,23,'#9f5a21');
    u.button('‹',143,229,70,53,()=>pick(-1),'cream',34);
    u.button('›',488,229,70,53,()=>pick(1),'cream',34);
    u.text(receiver?.name??'选择好友',350,255,26,ink,266);
    u.hit(221,229,258,53,()=>pick(1),'选择好友');
    u.button(this.subject||'填写主题',144,300,414,58,()=>g.keyboard(this.subject,48,v=>this.subject=v),'cream',22);
    u.rect(147,369,406,154,'#fff1c9',12,'#e8bf83',2);
    const lines=this.body.match(/[\s\S]{1,17}/gu)??['填写正文'];
    lines.slice(0,5).forEach((v,n)=>u.text(v,349,392+n*27,20,ink,375));
    u.hit(147,369,406,154,()=>g.keyboard(this.body,500,v=>this.body=v),'填写正文');
    const rows=giftable(g.state!.profile,g.market!.items);
    const catalog=new Map(g.market!.items.map(it=>[it.key,it]));
    u.text('可赠送的附件    '+this.gifts.size+' / 8',864,194,23);
    if(!rows.length)u.text('暂无可赠送的物品',858,371,23);
    g.page=Math.min(g.page,Math.max(0,Math.ceil(rows.length/6)-1));
    rows.slice(g.page*6,g.page*6+6).forEach((row,n)=>{
      const x=600+n%2*279,y=222+Math.floor(n/2)*111;
      const item=catalog.get(row.key),id=rowId(row),chosen=this.gifts.get(id);
      u.rect(x,y,264,99,chosen?'#fff398':'#fff8da',13,chosen?'#f28132':'#e7b772',3);
      if(item)u.image(item.art,x+8,y+8,76,80);
      u.text((item?.name??row.key)+(row.level?' +'+row.level:''),x+169,y+31,21,ink,163);
      u.text(chosen?'已选 ×'+chosen:'持有 ×'+row.count,x+168,y+68,19,'#0f8573');
      u.hit(x,y,264,99,()=>{
        if(chosen){this.gifts.delete(id);return;}
        if(this.gifts.size>=8)return g.toast('一封邮件最多附带 8 件物品');
        const max=Math.min(row.count,9999);
        if(max===1)this.gifts.set(id,1);
        else g.keyboard('1',4,value=>{
          if(!/^\d+$/.test(value)||+value<1||+value>max)return g.toast('请输入 1 至 '+max+' 的整数');
          this.gifts.set(id,+value);
        });
      },item?.name??row.key);
    });
    pager(u,g,rows.length,6,880,567);
    u.button('清空附件',143,550,193,62,()=>this.gifts.clear(),'cream',22);
    u.button('寄出',348,550,208,62,()=>{
      if(!receiver)return g.toast('请选择收件好友');
      if(!this.subject.trim())return g.toast('请填写邮件主题');
      if(!this.body.trim()&&!this.gifts.size)return g.toast('请填写正文或选择附件');
      const attachments:Gift[]=[];
      for(const [id,count] of this.gifts){
        const row=rows.find(r=>rowId(r)===id);
        if(!row||row.count<count)return g.toast('背包已变化，请重新选择附件');
        attachments.push({key:row.key,slot:row.slot,count});
      }
      const letter={id:receiver.id,subject:this.subject.trim(),body:this.body.trim(),profileKey:g.state!.profileKey,attachments};
      const warning=attachments.length?'寄出后将扣除所选的 '+attachments.length+' 组附件。':'';
      g.ask('确认寄出','发给 '+receiver.name+'？'+warning,()=>g.sendLetter(letter));
    });
  }
}
