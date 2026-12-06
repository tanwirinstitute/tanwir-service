import { NextResponse } from "next/server";
import { verifySession } from "@/lib/session";
import { callTanwirApi } from "./tanwirApi";

/** Session-checks the browser, then relays the call to the api service verbatim. */
export async function proxyToTanwirApi(path: string, init: { method?: string; body?: unknown } = {}): Promise<NextResponse> {
  if (!(await verifySession())) {
    return NextResponse.json({ success: false, message: "unauthorized" }, { status: 401 });
  }
  try {
    const response = await callTanwirApi(path, init);
    return new NextResponse(response.body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch (error) {
    console.error(`Tanwir API call ${path} failed:`, error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 502 });
  }
}
