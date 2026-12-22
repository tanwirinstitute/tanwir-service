export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { registerNodeOtel } = await import("@tanwir/shared/otel");
  registerNodeOtel("tanwir-emailer");
}
