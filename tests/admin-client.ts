import assert from 'node:assert/strict';

export const adminSetup = {
  account: '营地管理员', password: 'admin-example-9028', confirmPassword: 'admin-example-9028',
  question: '新营地的名字？', answer: '双月秘密花园',
};

export function adminCall(origin: string, path: string, data?: object, headers: Record<string,string> = {}) {
  return fetch(origin + '/api/admin/' + path, {
    method: data ? 'POST' : 'GET', body: JSON.stringify(data),
    headers: { origin, 'Content-Type': 'application/json', ...headers },
  });
}

export async function setupAdmin(origin: string) {
  const response = await adminCall(origin, 'auth/setup', adminSetup);
  assert.equal(response.status, 200, await response.text());
  return response.headers.get('set-cookie')!.split(';')[0]!;
}
