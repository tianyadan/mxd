const welcome = '欢迎来到苔光营地！可按昵称或角色 ID 搜索好友。请勿在聊天中透露密码或个人信息。';

const starWelcome = welcome.replace('苔光营地','星轨序章');
export const welcomeMigration = `
  UPDATE social_chat SET body='${starWelcome}'
    WHERE channel='system' AND sender IS NULL AND recipient IS NULL AND body='${welcome}';
`;

export const relationSchema = `
  CREATE TABLE IF NOT EXISTS social_links (
    sender TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    accepted INTEGER NOT NULL CHECK(accepted IN (0,1)),
    created INTEGER NOT NULL,
    PRIMARY KEY(sender,recipient), CHECK(sender<>recipient)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS social_incoming ON social_links(recipient,accepted);
  CREATE TABLE IF NOT EXISTS social_presence (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    last_seen INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS social_chat (
    id INTEGER PRIMARY KEY,
    channel TEXT NOT NULL CHECK(channel IN ('world','room','private','system')),
    sender TEXT REFERENCES users(id) ON DELETE CASCADE,
    recipient TEXT REFERENCES users(id) ON DELETE CASCADE,
    room TEXT REFERENCES rooms(code) ON DELETE SET NULL,
    members TEXT CHECK(members IS NULL OR json_type(members)='array'),
    body TEXT NOT NULL,
    prize TEXT CHECK(prize IS NULL OR json_type(prize)='object'),
    created INTEGER NOT NULL,
    CHECK((channel='room' OR room IS NULL) AND (channel='room')=(members IS NOT NULL)),
    CHECK((channel='private')=(recipient IS NOT NULL) OR channel='system'),
    CHECK((channel='system')=(sender IS NULL))
  ) STRICT;
  CREATE INDEX IF NOT EXISTS social_outgoing ON social_chat(sender,id) WHERE channel='private';
  CREATE INDEX IF NOT EXISTS social_room ON social_chat(room,id) WHERE room IS NOT NULL;
  CREATE INDEX IF NOT EXISTS social_prizes ON social_chat(id) WHERE channel='world' AND recipient IS NULL AND prize IS NOT NULL;
  CREATE INDEX IF NOT EXISTS social_sent ON social_chat(sender,created);
  CREATE INDEX IF NOT EXISTS social_received ON social_chat(channel,recipient,id);
  INSERT INTO social_chat(channel,body,created)
    SELECT 'system','${welcome}',CAST(unixepoch('subsec')*1000 AS INTEGER)
    WHERE NOT EXISTS(SELECT 1 FROM social_chat WHERE channel='system' AND recipient IS NULL);
`;

export const relationMysql = `
CREATE TABLE social_links (
  sender VARCHAR(36) NOT NULL,
  recipient VARCHAR(36) NOT NULL,
  accepted BIGINT NOT NULL CHECK(accepted IN (0,1)),
  created BIGINT NOT NULL,
  PRIMARY KEY(sender,recipient), CHECK(sender<>recipient),
  INDEX social_incoming(recipient,accepted),
  FOREIGN KEY(sender) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(recipient) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE social_presence (
  user_id VARCHAR(36) PRIMARY KEY,
  last_seen BIGINT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE social_chat (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  channel VARCHAR(16) NOT NULL,
  sender VARCHAR(36),
  recipient VARCHAR(36),
  room VARCHAR(5),
  members LONGTEXT CHECK(members IS NULL OR JSON_VALID(members)),
  body LONGTEXT NOT NULL,
  prize LONGTEXT CHECK(prize IS NULL OR JSON_VALID(prize)),
  created BIGINT NOT NULL,
  INDEX social_outgoing(sender,id),
  INDEX social_room(room,id),
  INDEX social_sent(sender,created),
  INDEX social_received(channel,recipient,id),
  FOREIGN KEY(sender) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(recipient) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(room) REFERENCES rooms(code) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
INSERT INTO social_chat(channel,body,created) VALUES('system','${starWelcome}',ROUND(UNIX_TIMESTAMP(CURRENT_TIMESTAMP(3))*1000));
`;
