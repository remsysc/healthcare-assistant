import { errorResponse, extractClientIp } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { exportPrescriptionPdf } from "@/modules/prescriptions/service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const result = await exportPrescriptionPdf(session.user, id, {
      ipAddress: extractClientIp(request),
    });

    return new Response(Buffer.from(result.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${result.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
