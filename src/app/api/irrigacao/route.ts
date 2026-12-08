import { GET as buscarThingspeak } from "@/app/api/thingspeak/route";
import { avaliarIrrigacao, avaliarLeiturasThingspeak } from "@/lib/ia/irrigacao";
import type { RespostaThingspeak } from "@/types/thingspeak";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const resp = await buscarThingspeak();
    if (!resp.ok) {
      const erro = (await resp.json().catch(() => null)) as { erro?: string } | null;
      return Response.json(
        { erro: erro?.erro ?? "Não foi possível obter leituras para análise de irrigação." },
        { status: resp.status },
      );
    }

    const dados = (await resp.json()) as RespostaThingspeak;
    const resultado = avaliarLeiturasThingspeak(dados.leituras);

    if (!resultado) {
      return Response.json({ erro: "Nenhuma leitura disponível para análise." }, { status: 404 });
    }

    return Response.json(resultado, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ erro: "Falha ao processar recomendação de irrigação." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const corpo = (await request.json()) as {
      temperatura?: number;
      umidadeAr?: number;
      umidadeSolo?: number;
      hora?: number;
    };

    if (
      typeof corpo.temperatura !== "number" ||
      typeof corpo.umidadeAr !== "number" ||
      typeof corpo.umidadeSolo !== "number"
    ) {
      return Response.json(
        { erro: "Informe temperatura, umidadeAr e umidadeSolo numéricos." },
        { status: 400 },
      );
    }

    const resultado = avaliarIrrigacao({
      temperatura: corpo.temperatura,
      umidadeAr: corpo.umidadeAr,
      umidadeSolo: corpo.umidadeSolo,
      hora: corpo.hora,
    });

    return Response.json(resultado, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ erro: "Requisição inválida." }, { status: 400 });
  }
}
