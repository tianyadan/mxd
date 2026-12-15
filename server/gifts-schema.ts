// 一个批次内每个账号只能兑换一次。共用码的总名额和单次码的占用由同一事务扣减。
export const giftSchema = `
  CREATE TABLE IF NOT EXISTS gift_batches (
    id INTEGER PRIMARY KEY,
    nonce TEXT NOT NULL UNIQUE,
    fingerprint TEXT NOT NULL,
    name TEXT NOT NULL,
    mode TEXT NOT NULL CHECK(mode IN ('single','shared')),
    quantity INTEGER NOT NULL CHECK(quantity>0),
    starts INTEGER NOT NULL,
    expires INTEGER NOT NULL CHECK(expires>starts),
    rewards TEXT NOT NULL CHECK(json_type(rewards)='array'),
    created INTEGER NOT NULL,
    disabled INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE IF NOT EXISTS gift_codes (
    code TEXT PRIMARY KEY CHECK(length(code)=16),
    batch INTEGER NOT NULL REFERENCES gift_batches(id),
    used INTEGER NOT NULL DEFAULT 0 CHECK(used>=0),
    UNIQUE(batch,code)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS gift_claims (
    batch INTEGER NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id),
    code TEXT NOT NULL,
    created INTEGER NOT NULL,
    PRIMARY KEY(batch,user_id),
    FOREIGN KEY(batch,code) REFERENCES gift_codes(batch,code)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS gift_history ON gift_claims(batch,created DESC);
`;

export const giftMysql = `
CREATE TABLE gift_batches (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  nonce CHAR(32) NOT NULL UNIQUE,
  fingerprint CHAR(64) NOT NULL,
  name VARCHAR(128) NOT NULL,
  mode VARCHAR(16) NOT NULL CHECK(mode IN ('single','shared')),
  quantity BIGINT NOT NULL CHECK(quantity>0),
  starts BIGINT NOT NULL,
  expires BIGINT NOT NULL CHECK(expires>starts),
  rewards LONGTEXT NOT NULL CHECK(JSON_VALID(rewards) AND JSON_TYPE(rewards)='ARRAY'),
  created BIGINT NOT NULL,
  disabled BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE gift_codes (
  code CHAR(16) PRIMARY KEY,
  batch BIGINT NOT NULL,
  used BIGINT NOT NULL DEFAULT 0 CHECK(used>=0),
  UNIQUE(batch,code),
  FOREIGN KEY(batch) REFERENCES gift_batches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE gift_claims (
  batch BIGINT NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  code CHAR(16) NOT NULL,
  created BIGINT NOT NULL,
  PRIMARY KEY(batch,user_id),
  INDEX gift_history(batch,created DESC),
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(batch,code) REFERENCES gift_codes(batch,code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
`;
