import { spawn } from 'node:child_process';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const platform = process.argv[2];
if (!['web-desktop', 'wechatgame'].includes(platform)) throw new Error('不支持的构建平台');
const editor = process.env.COCOS_CREATOR;
if (!editor) {
  console.error('未配置 COCOS_CREATOR。请安装 Cocos Creator 3.8.8 并将此环境变量设为编辑器可执行文件的绝对路径。');
  process.exit(1);
}
await access(editor);
const root = fileURLToPath(new URL('../', import.meta.url));
const paths = ['MainMenu', 'DungeonSelect', 'Battle'];
const scenes = await Promise.all(paths.map(async name => ({ url: `db://assets/scenes/${name}.scene`, uuid: JSON.parse(await readFile(`${root}/assets/scenes/${name}.scene.meta`, 'utf8')).uuid })));
const options = { platform, debug: true, scenes, startScene: scenes[0].uuid };
if (platform === 'wechatgame') {
  if (!process.env.WECHAT_APP_ID) { console.error('微信构建还需设置 WECHAT_APP_ID；不会代填或提交发布。'); process.exit(1); }
  options.packages = { wechatgame: { appid: process.env.WECHAT_APP_ID, orientation: 'landscape' } };
}
await mkdir(`${root}/build`, { recursive: true });
const configPath = `${root}/build/${platform}.config.json`;
await writeFile(configPath, JSON.stringify(options, null, 2));
const child = spawn(editor, ['--project', root, '--build', `configPath=${configPath}`], { stdio: 'inherit' });
child.on('error', error => { console.error(error.message); process.exitCode = 1; });
// Cocos 的命令行成功码是 36，并非通常的 0。
child.on('exit', code => { process.exitCode = code === 36 ? 0 : 1; });
