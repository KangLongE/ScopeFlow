process.env.SCOPEFLOW_ENV = "test";
process.env.DATABASE_ENVIRONMENT = "test";

const originalFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input, "http://127.0.0.1");
  if (url.hostname === "api.groq.com") throw new Error("Tests must supply a mocked AI response");
  return originalFetch(input, init);
};
