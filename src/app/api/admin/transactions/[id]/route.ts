import { NextResponse } from "next/server";
import { fetchAdminTransactionDetail } from "@/lib/admin/voting-transactions";
import { getAdminSession } from "@/lib/supabase/admin-auth";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json(
      { error: "Invalid transaction id." },
      { status: 400 }
    );
  }

  const transaction = await fetchAdminTransactionDetail(id);
  if (!transaction) {
    return NextResponse.json(
      { error: "Transaction not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, transaction });
}
