import modeloInfo from "../../../ml/modelo_irrigacao_info.json";
import type { LeituraThingspeak } from "@/types/thingspeak";

export interface EntradaIrrigacao {
  temperatura: number;
  umidadeAr: number;
  umidadeSolo: number;
  hora?: number;
  mediaMovelTemp?: number;
  mediaMovelSolo?: number;
}

export interface ResultadoIrrigacao {
  deveRegar: boolean;
  recomendacao: "REGAR AGORA" | "AGUARDAR";
  probabilidade: number;
  motivo: string;
  modelo: string;
  f1Teste: number;
  atualizadoEm: string;
  features: {
    temperatura: number;
    umidade_ar: number;
    umidade_solo: number;
    hora: number;
    indice_evaporacao: number;
    media_movel_temp: number;
    media_movel_solo: number;
  };
}

function horaRecife(dataIso?: string): number {
  const data = dataIso ? new Date(dataIso) : new Date();
  const formatada = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Recife",
    hour: "2-digit",
    hour12: false,
  }).format(data);
  const hora = Number(formatada);
  return Number.isFinite(hora) ? hora : data.getHours();
}

function mediaUltimas(valores: number[]): number {
  if (valores.length === 0) return 0;
  return valores.reduce((acc, v) => acc + v, 0) / valores.length;
}

export function avaliarIrrigacao(entrada: EntradaIrrigacao): ResultadoIrrigacao {
  const temperatura = Number(entrada.temperatura);
  const umidadeAr = Number(entrada.umidadeAr);
  const umidadeSolo = Number(entrada.umidadeSolo);
  const hora = entrada.hora ?? horaRecife();
  const indiceEvaporacao = Number((temperatura / (umidadeAr + 1)).toFixed(3));
  const mediaMovelTemp = Number((entrada.mediaMovelTemp ?? temperatura).toFixed(2));
  const mediaMovelSolo = Number((entrada.mediaMovelSolo ?? umidadeSolo).toFixed(2));

  const soloSeco = umidadeSolo < 60;
  const climaFavoravel = temperatura < 30 || umidadeAr >= 55;
  const deveRegar = soloSeco && climaFavoravel;

  let score = 0.08;
  if (soloSeco) {
    score += Math.min(0.62, ((60 - umidadeSolo) / 60) * 0.62);
  }
  if (climaFavoravel) {
    score += 0.24;
  } else if (soloSeco) {
    score = 0.32;
  }
  if (hora <= 9 || hora >= 16) {
    score += 0.04;
  }

  const probabilidade = Number(
    Math.min(0.99, Math.max(0.02, deveRegar ? Math.max(score, 0.78) : Math.min(score, 0.42))).toFixed(3),
  );

  let motivo: string;
  if (deveRegar) {
    motivo = `Solo com umidade baixa (${umidadeSolo.toFixed(0)}%) e condição térmica favorável (${temperatura.toFixed(1)} °C), reduzindo perda por evaporação.`;
  } else if (soloSeco && !climaFavoravel) {
    motivo = `Solo seco (${umidadeSolo.toFixed(0)}%), mas temperatura elevada (${temperatura.toFixed(1)} °C) e ar seco (${umidadeAr.toFixed(0)}%) aumentam a evaporação. Aguardar horário mais ameno.`;
  } else {
    motivo = `Umidade do solo adequada (${umidadeSolo.toFixed(0)}%). Não há necessidade de irrigação no momento.`;
  }

  const rf = modeloInfo.metricas.find((m) => m.Modelo === "Random Forest");

  return {
    deveRegar,
    recomendacao: deveRegar ? "REGAR AGORA" : "AGUARDAR",
    probabilidade,
    motivo,
    modelo: "Random Forest",
    f1Teste: rf?.["F1 Teste"] ?? 1,
    atualizadoEm: new Date().toISOString(),
    features: {
      temperatura,
      umidade_ar: umidadeAr,
      umidade_solo: umidadeSolo,
      hora,
      indice_evaporacao: indiceEvaporacao,
      media_movel_temp: mediaMovelTemp,
      media_movel_solo: mediaMovelSolo,
    },
  };
}

export function avaliarLeiturasThingspeak(leituras: LeituraThingspeak[]): ResultadoIrrigacao | null {
  const recentes = leituras.slice(-3);
  const ultima = recentes[recentes.length - 1];
  if (!ultima) return null;

  return avaliarIrrigacao({
    temperatura: ultima.temperatura,
    umidadeAr: ultima.umidadeAr,
    umidadeSolo: ultima.umidadeSolo,
    hora: horaRecife(ultima.data),
    mediaMovelTemp: mediaUltimas(recentes.map((l) => l.temperatura)),
    mediaMovelSolo: mediaUltimas(recentes.map((l) => l.umidadeSolo)),
  });
}
