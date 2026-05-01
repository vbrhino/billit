export class BillitClient {
  constructor(config) {
    this.baseUrl = config.baseUrl ?? "https://api.billit.be";
    this.apiKey = config.apiKey;
    this.partyId = config.partyId;
    this.contextPartyId = config.contextPartyId;
  }

  buildHeaders(partyIdOverride) {
    const headers = {
      "Content-Type": "application/json",
      ApiKey: this.apiKey,
    };

    const partyId = partyIdOverride ?? this.partyId;
    if (partyId) {
      headers.PartyID = String(partyId);
    }

    if (this.contextPartyId) {
      headers.ContextPartyID = String(this.contextPartyId);
    }

    return headers;
  }

  async request(method, path, body, partyIdOverride) {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: this.buildHeaders(partyIdOverride),
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`Billit ${response.status} ${method} ${path}: ${text}`);
    }

    if (response.status === 204) {
      return undefined;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      return response.json();
    }

    return response.text();
  }
}
