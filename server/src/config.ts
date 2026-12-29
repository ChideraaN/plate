function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. See .env.example.`);
  return value;
}

required('ANTHROPIC_API_KEY'); // read by the Anthropic client itself

export const config = {
  passcode: required('APP_PASSCODE'),
  model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-6',
  port: Number(process.env.PORT || 8787),
};
