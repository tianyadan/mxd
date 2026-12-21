// 机器人只保留匹配所需的装扮和身份，不是玩家，也不占用账号、好友或背包记录。
// 仅在迁移时预置。之后数量由 enabled 决定，包括管理员停用全部机器人的情况。
const columns='id,name,gender,outfit,weapon,level,enabled';
const starters = `
  ('bot:01','海盐薄荷','male','29','07',8,1),
  ('bot:02','橘子汽水','female','32','10',12,1),
  ('bot:03','晚风听竹','male','09','08',18,1),
  ('bot:04','白露微晴','female','27','04',23,1)`;
const highland = `
  ('bot:05','橙花星雨','female','27','07',16,1),
  ('bot:06','云上长风','male','29','08',21,1),
  ('bot:07','琥珀晨光','male','09','10',14,1),
  ('bot:08','青岚小筑','female','32','04',19,1)`;

// Only expand the untouched original roster. Custom and disabled pools stay intact.
export const highlandBots = `
WITH original(${columns}) AS (VALUES ${starters}), extra(${columns}) AS (VALUES ${highland})
INSERT INTO pvp_bots(${columns}) SELECT * FROM extra
  WHERE (SELECT COUNT(*) FROM pvp_bots)=4
  AND NOT EXISTS(SELECT * FROM original EXCEPT SELECT ${columns} FROM pvp_bots);
`;

export const botSchema = `
CREATE TABLE IF NOT EXISTS pvp_bots (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  gender TEXT NOT NULL CHECK(gender IN ('male','female')),
  outfit TEXT NOT NULL,
  weapon TEXT NOT NULL,
  level INTEGER NOT NULL CHECK(level >= 1),
  enabled INTEGER NOT NULL CHECK(enabled IN (0,1))
) STRICT;
INSERT OR IGNORE INTO pvp_bots(${columns}) VALUES ${starters};
`;

export const botMysql = `
CREATE TABLE pvp_bots (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(48) COLLATE utf8mb4_0900_as_ci NOT NULL UNIQUE,
  gender VARCHAR(6) NOT NULL CHECK(gender IN ('male','female')),
  outfit VARCHAR(64) NOT NULL,
  weapon VARCHAR(64) NOT NULL,
  level BIGINT NOT NULL CHECK(level >= 1),
  enabled BIGINT NOT NULL CHECK(enabled IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
INSERT INTO pvp_bots(${columns}) VALUES ${starters}, ${highland};
`;
