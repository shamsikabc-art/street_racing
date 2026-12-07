export const GOOGLE_PROVIDER = 'google';

export function isVerifiedGoogleUser(user) {
  return Boolean(user?.id && user.is_anonymous !== true &&
    user.email_confirmed_at &&
    user.identities?.some(identity => identity.provider === GOOGLE_PROVIDER));
}

export function googleLogin(client, allowedReturn) {
  const target = new URL(allowedReturn);
  if (target.protocol !== 'https:' || target.search || target.hash || target.username || target.password) {
    throw new Error('Вход через Google требует проверенный HTTPS-адрес.');
  }
  return async () => {
    const { error } = await client.auth.signInWithOAuth({
      provider: GOOGLE_PROVIDER,
      options: { redirectTo: target.href, scopes: 'openid email profile' },
    });
    if (error) throw new Error('Не удалось открыть вход через Google.');
  };
}
