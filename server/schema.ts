import { giftSchema, giftMysql } from './gifts-schema';
import { botSchema, botMysql, highlandBots } from './bots-schema';
import { relationSchema, relationMysql, welcomeMigration } from './relations-schema';
// 迁移仅追加，索引 + 1 即 PRAGMA user_version。旧库先做一致性快照，再原子升级。
export const migrations = [`
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    salt BLOB NOT NULL CHECK(length(salt) = 16),
    password_hash BLOB NOT NULL CHECK(length(password_hash) = 32),
    profile TEXT NOT NULL CHECK(json_valid(profile) AND json_type(profile) = 'object')
  ) STRICT;
  CREATE TABLE sessions (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    token_hash BLOB NOT NULL UNIQUE CHECK(length(token_hash) = 32),
    expires_at INTEGER NOT NULL
  ) STRICT;
`, `
  CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, body TEXT NOT NULL CHECK(json_valid(body))) STRICT;
  CREATE TABLE IF NOT EXISTS seats(
    user TEXT PRIMARY KEY REFERENCES users(id), room TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE
  ) STRICT;
  CREATE TABLE IF NOT EXISTS requests(
    user TEXT REFERENCES users(id), nonce TEXT, fingerprint TEXT NOT NULL, created INTEGER NOT NULL,
    PRIMARY KEY(user, nonce)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS results(
    user TEXT REFERENCES users(id), match TEXT, dungeon TEXT NOT NULL, won INTEGER NOT NULL,
    stars INTEGER NOT NULL, rounds INTEGER NOT NULL, reward TEXT NOT NULL, created INTEGER NOT NULL,
    PRIMARY KEY(user, match)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ledger(
    user TEXT REFERENCES users(id), source TEXT, item TEXT NOT NULL,
    previous TEXT NOT NULL, balance TEXT NOT NULL, created INTEGER NOT NULL,
    PRIMARY KEY(user, source)
  ) STRICT;

  CREATE TABLE retired_rooms (
    id INTEGER PRIMARY KEY, retired_at INTEGER NOT NULL, body TEXT NOT NULL CHECK(json_valid(body))
  ) STRICT;
`, `
  ALTER TABLE results ADD COLUMN difficulty TEXT NOT NULL DEFAULT 'easy'
    CHECK(difficulty IN ('easy','normal','hard'));
`, `
  -- V4 changes the JSON contract inside users.profile. Advance user_version to
  -- snapshot the v3 database first and prevent older servers from opening v4.
  -- Store.profile upgrades each record only after validating it.
`, `
  -- V5 adds equipment, stacked items, fragments and study progress to profile JSON.
`, `
  -- V6 assigns persistent accessory instances to existing inventories.
`, `
  CREATE TABLE IF NOT EXISTS loot_pools(
    dungeon TEXT NOT NULL, stage INTEGER NOT NULL CHECK(stage IN (1,2)),
    revision INTEGER NOT NULL, entries TEXT NOT NULL CHECK(json_valid(entries)),
    updated INTEGER NOT NULL, seconds INTEGER NOT NULL DEFAULT 20,
    duplicate INTEGER NOT NULL DEFAULT 5, PRIMARY KEY(dungeon,stage,revision)
  ) STRICT;
`, `
  -- V8 snapshots the old XP scale and loot configuration before profile v7.
  -- Store.profile converts the XP bar and keeps per-instance equipment rolls.
`, relationSchema + `
  CREATE TABLE IF NOT EXISTS market_edits (
    revision INTEGER PRIMARY KEY,
    code TEXT NOT NULL,
    patch TEXT NOT NULL CHECK(json_type(patch)='object'),
    created INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sanctions (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL CHECK(mode IN ('login','mute','pvp','pve')),
    expires INTEGER NOT NULL,
    PRIMARY KEY(user_id,mode)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS letters (
    id TEXT PRIMARY KEY,
    recipient TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sender TEXT NOT NULL,
    nonce TEXT NOT NULL,
    fingerprint TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    attachments TEXT NOT NULL CHECK(json_type(attachments)='array'),
    created INTEGER NOT NULL,
    opened INTEGER NOT NULL DEFAULT 0,
    claimed INTEGER NOT NULL DEFAULT 0,
    removed INTEGER NOT NULL DEFAULT 0,
    UNIQUE(sender,nonce)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS inbox ON letters(recipient,removed,created DESC);
`, `
  CREATE TABLE IF NOT EXISTS letter_expiry (
    letter TEXT PRIMARY KEY REFERENCES letters(id) ON DELETE CASCADE, expires INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS expiration ON letter_expiry(expires);
  CREATE TABLE IF NOT EXISTS quest_edits (
    revision INTEGER PRIMARY KEY, code TEXT NOT NULL, body TEXT NOT NULL CHECK(json_type(body)='object'),
    created INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS quest_progress (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, quest TEXT NOT NULL,
    period INTEGER NOT NULL, progress INTEGER NOT NULL, completed INTEGER NOT NULL,
    PRIMARY KEY(user_id,quest,period)
  ) STRICT;
`, `
  CREATE TABLE IF NOT EXISTS farms (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL CHECK(json_type(body)='object')
  ) STRICT;
`, `
  CREATE TABLE IF NOT EXISTS remembered_logins (
    token_hash BLOB PRIMARY KEY CHECK(length(token_hash)=32),
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS remembered_user ON remembered_logins(user_id);
`, giftSchema, botSchema, welcomeMigration, `
  CREATE TABLE IF NOT EXISTS farm_gacha (
    version INTEGER PRIMARY KEY,
    body TEXT NOT NULL CHECK(json_type(body)='object'),
    created INTEGER NOT NULL
  ) STRICT;
`, `
  -- A user's public name may change. Authentication never uses the public directory.
  CREATE TABLE IF NOT EXISTS login_accounts (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    account TEXT NOT NULL COLLATE NOCASE UNIQUE
  ) STRICT;
`, `
  -- Earlier completions were paid on victory. Only new completions create a pending award.
  CREATE TABLE IF NOT EXISTS quest_pending (
    user_id TEXT NOT NULL, quest TEXT NOT NULL, period INTEGER NOT NULL,
    body TEXT NOT NULL CHECK(json_type(body)='object'),
    PRIMARY KEY(user_id,quest,period),
    FOREIGN KEY(user_id,quest,period) REFERENCES quest_progress(user_id,quest,period) ON DELETE CASCADE
  ) STRICT;
`, `
  -- Only new registrations opt into this journey. Existing accounts remain unrestricted.
  CREATE TABLE IF NOT EXISTS journeys (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    gear INTEGER NOT NULL DEFAULT 0, weapon INTEGER NOT NULL DEFAULT 0,
    outfit INTEGER NOT NULL DEFAULT 0, graduated INTEGER NOT NULL DEFAULT 0
  ) STRICT;
`, `
  CREATE TABLE IF NOT EXISTS duel_records (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    match_id TEXT NOT NULL,
    won INTEGER NOT NULL CHECK(won IN (0,1)),
    PRIMARY KEY(user_id, match_id)
  ) STRICT;
  -- The previous 1v1 settlement wrote one audited entry per human player.
  -- Only import explicit results. A flip, a purchase or a PvE clear is not a duel.
  INSERT INTO duel_records(user_id,match_id,won)
    SELECT user,substr(source,6),json_extract(item,'$.won') FROM ledger
    WHERE user IS NOT NULL AND source GLOB 'duel:?*'
      AND CASE WHEN json_valid(item) THEN
        json_extract(item,'$.kind')='duel-settlement' AND json_type(item,'$.won') IN ('true','false')
      ELSE 0 END
    ON CONFLICT(user_id,match_id) DO NOTHING;
  -- A rebuildable public projection. Save changes invalidate it in the same transaction.
  CREATE TABLE IF NOT EXISTS hall_scores (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    revision INTEGER NOT NULL,
    power INTEGER NOT NULL,
    level INTEGER NOT NULL,
    xp INTEGER NOT NULL,
    vip INTEGER NOT NULL
  ) STRICT;
  CREATE TRIGGER IF NOT EXISTS refresh_hall AFTER UPDATE OF profile ON users
    BEGIN DELETE FROM hall_scores WHERE user_id=NEW.id; END;
`, highlandBots, `
  CREATE TABLE IF NOT EXISTS admin_account (
    id INTEGER PRIMARY KEY CHECK(id=1),
    account TEXT NOT NULL, question TEXT NOT NULL,
    password_salt BLOB NOT NULL CHECK(length(password_salt)=16),
    password_hash BLOB NOT NULL CHECK(length(password_hash)=32),
    answer_salt BLOB NOT NULL CHECK(length(answer_salt)=16),
    answer_hash BLOB NOT NULL CHECK(length(answer_hash)=32),
    session_hash BLOB CHECK(length(session_hash)=32),
    expires_at INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE IF NOT EXISTS market_discounts (revision INTEGER PRIMARY KEY, config TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS event_program (
    id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS event_posters (
    id TEXT PRIMARY KEY, jpeg BLOB NOT NULL, created INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS event_progress (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL, wins INTEGER NOT NULL DEFAULT 0, claimed_at INTEGER,
    PRIMARY KEY(user_id,event_id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS event_preferences (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    muted INTEGER NOT NULL CHECK(muted IN (0,1))
  ) STRICT;
`, `
  -- VIP administration uses one receipt per request across all users.
  CREATE UNIQUE INDEX IF NOT EXISTS vip_admin_receipt ON ledger(source)
    WHERE source GLOB 'vip-admin:*';
`] as const;

// MySQL 8.0.16+ 空库建表参考。保留原列名、顺序和毫秒时间戳。
// JSON 文本保持原始序列化，避免重排键影响资料摘要。账号切换排序规则前需检查重名。
// 迁移时另行适配驱动、事务、占位符和 UPSERT，SQLite 服务不执行此脚本。
export const mysqlSchema = `
CREATE TABLE users (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(48) COLLATE utf8mb4_0900_as_ci NOT NULL UNIQUE,
  salt VARBINARY(16) NOT NULL CHECK (LENGTH(salt)=16),
  password_hash VARBINARY(32) NOT NULL CHECK (LENGTH(password_hash)=32),
  profile LONGTEXT NOT NULL CHECK (JSON_VALID(profile) AND JSON_TYPE(profile)='OBJECT')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE login_accounts (
  user_id VARCHAR(36) PRIMARY KEY,
  account VARCHAR(48) COLLATE utf8mb4_0900_as_ci NOT NULL UNIQUE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE sessions (
  user_id VARCHAR(36) PRIMARY KEY,
  token_hash VARBINARY(32) NOT NULL UNIQUE CHECK (LENGTH(token_hash)=32),
  expires_at BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE remembered_logins (
  token_hash VARBINARY(32) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  expires_at BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE rooms (
  code VARCHAR(5) PRIMARY KEY,
  body LONGTEXT NOT NULL CHECK (JSON_VALID(body))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE seats (
  \`user\` VARCHAR(36) PRIMARY KEY,
  room VARCHAR(5) NOT NULL,
  FOREIGN KEY (\`user\`) REFERENCES users(id),
  FOREIGN KEY (room) REFERENCES rooms(code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE requests (
  \`user\` VARCHAR(36) NOT NULL,
  nonce VARCHAR(80) NOT NULL,
  fingerprint CHAR(64) NOT NULL,
  created BIGINT NOT NULL,
  PRIMARY KEY (\`user\`, nonce),
  FOREIGN KEY (\`user\`) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE results (
  \`user\` VARCHAR(36) NOT NULL,
  \`match\` VARCHAR(36) NOT NULL,
  dungeon VARCHAR(128) NOT NULL,
  won BIGINT NOT NULL,
  stars BIGINT NOT NULL,
  rounds BIGINT NOT NULL,
  reward LONGTEXT NOT NULL,
  created BIGINT NOT NULL,
  difficulty VARCHAR(16) NOT NULL DEFAULT 'easy' CHECK (difficulty IN ('easy','normal','hard')),
  PRIMARY KEY (\`user\`, \`match\`),
  FOREIGN KEY (\`user\`) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE ledger (
  \`user\` VARCHAR(36) NOT NULL,
  source VARCHAR(128) NOT NULL,
  item LONGTEXT NOT NULL,
  previous LONGTEXT NOT NULL,
  balance LONGTEXT NOT NULL,
  created BIGINT NOT NULL,
  PRIMARY KEY (\`user\`, source),
  FOREIGN KEY (\`user\`) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE UNIQUE INDEX vip_admin_receipt ON ledger ((CASE WHEN source LIKE 'vip-admin:%' THEN source END));

CREATE TABLE retired_rooms (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  retired_at BIGINT NOT NULL,
  body LONGTEXT NOT NULL CHECK (JSON_VALID(body))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE loot_pools (
  dungeon VARCHAR(128) NOT NULL,
  stage BIGINT NOT NULL CHECK (stage IN (1,2)),
  revision BIGINT NOT NULL,
  entries LONGTEXT NOT NULL CHECK (JSON_VALID(entries)),
  updated BIGINT NOT NULL,
  seconds BIGINT NOT NULL DEFAULT 20,
  \`duplicate\` BIGINT NOT NULL DEFAULT 5,
  PRIMARY KEY (dungeon, stage, revision)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
${relationMysql}
CREATE TABLE market_edits (
  revision BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(64) NOT NULL,
  patch LONGTEXT NOT NULL CHECK(JSON_VALID(patch)),
  created BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE sanctions (
  user_id VARCHAR(36) NOT NULL,
  mode VARCHAR(16) NOT NULL,
  expires BIGINT NOT NULL,
  PRIMARY KEY(user_id,mode),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE letters (
  id VARCHAR(36) PRIMARY KEY,
  recipient VARCHAR(36) NOT NULL,
  sender VARCHAR(36) NOT NULL,
  nonce CHAR(32) NOT NULL,
  fingerprint CHAR(64) NOT NULL,
  subject VARCHAR(192) NOT NULL,
  body LONGTEXT NOT NULL,
  attachments LONGTEXT NOT NULL CHECK(JSON_VALID(attachments)),
  created BIGINT NOT NULL,
  opened BIGINT NOT NULL DEFAULT 0,
  claimed BIGINT NOT NULL DEFAULT 0,
  removed BIGINT NOT NULL DEFAULT 0,
  UNIQUE(sender,nonce),
  INDEX inbox(recipient,removed,created),
  FOREIGN KEY(recipient) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE letter_expiry (
  letter VARCHAR(36) PRIMARY KEY,
  expires BIGINT NOT NULL,
  INDEX expiration(expires),
  FOREIGN KEY(letter) REFERENCES letters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE quest_edits (
  revision BIGINT PRIMARY KEY AUTO_INCREMENT,
  code VARCHAR(128) NOT NULL,
  body LONGTEXT NOT NULL CHECK(JSON_VALID(body)),
  created BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE farms (
  user_id VARCHAR(36) PRIMARY KEY,
  body LONGTEXT NOT NULL CHECK(JSON_VALID(body) AND JSON_TYPE(body)='OBJECT'),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE farm_gacha (
  version BIGINT PRIMARY KEY,
  body LONGTEXT NOT NULL CHECK(JSON_VALID(body) AND JSON_TYPE(body)='OBJECT'),
  created BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE quest_progress (
  user_id VARCHAR(36) NOT NULL,
  quest VARCHAR(128) NOT NULL,
  period BIGINT NOT NULL,
  progress BIGINT NOT NULL,
  completed BIGINT NOT NULL,
  PRIMARY KEY(user_id,quest,period),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE quest_pending (
  user_id VARCHAR(36) NOT NULL,
  quest VARCHAR(128) NOT NULL,
  period BIGINT NOT NULL,
  body LONGTEXT NOT NULL CHECK(JSON_VALID(body) AND JSON_TYPE(body)='OBJECT'),
  PRIMARY KEY(user_id,quest,period),
  FOREIGN KEY(user_id,quest,period) REFERENCES quest_progress(user_id,quest,period) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE journeys (
  user_id VARCHAR(36) PRIMARY KEY,
  gear BIGINT NOT NULL DEFAULT 0,
  weapon BIGINT NOT NULL DEFAULT 0,
  outfit BIGINT NOT NULL DEFAULT 0,
  graduated BIGINT NOT NULL DEFAULT 0,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE duel_records (
  user_id VARCHAR(36) NOT NULL,
  match_id VARCHAR(36) NOT NULL,
  won BIGINT NOT NULL,
  PRIMARY KEY(user_id,match_id),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE hall_scores (
  user_id VARCHAR(36) PRIMARY KEY,
  revision BIGINT NOT NULL,
  power BIGINT NOT NULL,
  level BIGINT NOT NULL,
  xp BIGINT NOT NULL,
  vip BIGINT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
${giftMysql}
${botMysql}
CREATE TABLE admin_account (
  id BIGINT PRIMARY KEY CHECK(id=1),
  account VARCHAR(32) NOT NULL,
  question VARCHAR(120) NOT NULL,
  password_salt VARBINARY(16) NOT NULL,
  password_hash VARBINARY(32) NOT NULL,
  answer_salt VARBINARY(16) NOT NULL,
  answer_hash VARBINARY(32) NOT NULL,
  session_hash VARBINARY(32),
  expires_at BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE market_discounts (
  revision BIGINT PRIMARY KEY,
  config LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE event_program (
  id BIGINT PRIMARY KEY CHECK(id=1),
  revision BIGINT NOT NULL,
  body LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE event_posters (
  id VARCHAR(64) PRIMARY KEY,
  jpeg MEDIUMBLOB NOT NULL,
  created BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE event_progress (
  user_id VARCHAR(36) NOT NULL,
  event_id VARCHAR(36) NOT NULL,
  wins BIGINT NOT NULL DEFAULT 0,
  claimed_at BIGINT,
  PRIMARY KEY(user_id,event_id),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE event_preferences (
  user_id VARCHAR(36) PRIMARY KEY,
  muted BIGINT NOT NULL CHECK(muted IN (0,1)),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
`;
