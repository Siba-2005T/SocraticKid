import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const PYTHON_API = process.env.PYTHON_API_INTERNAL ?? "http://localhost:8000";

export const dynamic = 'force-dynamic';

async function getUserHeaders(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET! });
  if (!token) return null;
  return {
    "X-User-Id": (token.id as string) ?? (token.sub as string) ?? "",
    "Content-Type": "application/json",
  };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const headers = await getUserHeaders(req);
  if (!headers) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const pythonRes = await fetch(`${PYTHON_API}/api/session/${id}`, { headers });
    if (!pythonRes.ok) return NextResponse.json({ error: "Failed to fetch" }, { status: pythonRes.status });
    return NextResponse.json(await pythonRes.json());
  } catch {
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const headers = await getUserHeaders(req);
  if (!headers) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const pythonRes = await fetch(`${PYTHON_API}/api/session/${id}`, {
      method: "DELETE",
      headers,
    });
    if (!pythonRes.ok) return NextResponse.json({ error: "Failed" }, { status: pythonRes.status });
    return NextResponse.json(await pythonRes.json());
  } catch {
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const headers = await getUserHeaders(req);
  if (!headers) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // ?action=rename | pin
  const url = new URL(req.url);
  const action = url.searchParams.get("action");
  const body = await req.json();

  const endpoint =
    action === "rename"
      ? `${PYTHON_API}/api/session/${id}/rename`
      : `${PYTHON_API}/api/session/${id}/pin`;

  try {
    const pythonRes = await fetch(endpoint, {
      method: "PATCH",
      headers,
      body: JSON.stringify(body),
    });
    if (!pythonRes.ok) return NextResponse.json({ error: "Failed" }, { status: pythonRes.status });
    return NextResponse.json(await pythonRes.json());
  } catch {
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
