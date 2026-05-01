function getRequiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseOptionalInteger(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    return undefined;
  }

  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be an integer when set.`);
  }

  return parsed;
}

export function getBillitConfig() {
  return {
    apiKey: getRequiredEnv("BILLIT_API_KEY"),
    partyId: parseOptionalInteger("BILLIT_PARTY_ID"),
    contextPartyId: parseOptionalInteger("BILLIT_CONTEXT_PARTY_ID"),
    baseUrl: process.env.BILLIT_BASE_URL?.trim() || undefined,
  };
}
