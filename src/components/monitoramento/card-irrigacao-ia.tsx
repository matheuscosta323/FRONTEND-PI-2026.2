"use client";

import { useState } from "react";
import { Droplets, RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import { usePolling } from "@/hooks/use-polling";
import { num } from "@/lib/format";
import type { ResultadoIrrigacao } from "@/lib/ia/irrigacao";

async function buscarIrrigacaoAoVivo(): Promise<ResultadoIrrigacao> {
  const resp = await fetch("/api/irrigacao", { cache: "no-store" });
  const corpo = (await resp.json().catch(() => null)) as
    | ResultadoIrrigacao
    | { erro?: string }
    | null;

  if (!resp.ok || !corpo || !("recomendacao" in corpo)) {
    throw new Error(corpo && "erro" in corpo ? (corpo.erro ?? "Erro ao consultar IA.") : "Erro ao consultar IA.");
  }

  return corpo;
}

export function CardIrrigacaoIA() {
  const { dados: aoVivo, erro: erroAoVivo } = usePolling(buscarIrrigacaoAoVivo);
  const [simulacao, setSimulacao] = useState<ResultadoIrrigacao | null>(null);
  const [erroSimulacao, setErroSimulacao] = useState<string | null>(null);
  const [simulando, setSimulando] = useState(false);

  const [temp, setTemp] = useState("27.5");
  const [umidSolo, setUmidSolo] = useState("35");
  const [umidAr, setUmidAr] = useState("62");

  const emSimulacao = simulacao !== null;
  const resultado = simulacao ?? aoVivo;
  const erro =
    erroSimulacao ??
    (emSimulacao ? null : erroAoVivo instanceof Error ? erroAoVivo.message : erroAoVivo ? String(erroAoVivo) : null);

  async function rodarSimulacao(e: React.FormEvent) {
    e.preventDefault();
    try {
      const resp = await fetch("/api/irrigacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          temperatura: Number(temp),
          umidadeSolo: Number(umidSolo),
          umidadeAr: Number(umidAr),
        }),
      });
      const corpo = (await resp.json().catch(() => null)) as
        | ResultadoIrrigacao
        | { erro?: string }
        | null;

      if (!resp.ok || !corpo || !("recomendacao" in corpo)) {
        setErroSimulacao(corpo && "erro" in corpo ? (corpo.erro ?? "Erro na simulação.") : "Erro na simulação.");
        return;
      }

      setErroSimulacao(null);
      setSimulacao(corpo);
    } catch {
      setErroSimulacao("Não foi possível executar a simulação.");
    }
  }

  return (
    <section className="card flex flex-col gap-[16px]" aria-label="Recomendação de Irrigação por IA">
      <div className="card-head" style={{ marginBottom: 0 }}>
        <div className="flex items-center gap-[10px]">
          <span className="stat-icon umid" aria-hidden="true">
            <Sparkles className="w-[18px] h-[18px]" />
          </span>
          <div>
            <h2>Recomendação de Irrigação (IA)</h2>
            <p className="text-[12px] text-[var(--texto-suave)]">
              {resultado
                ? `Modelo ${resultado.modelo} · F1 ${(resultado.f1Teste * 100).toFixed(0)}%${emSimulacao ? " · Cenário simulado" : " · Leitura em tempo real"}`
                : "Analisando condições dos sensores..."}
            </p>
          </div>
        </div>

        <div className="botoes">
          {emSimulacao && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setSimulando(false);
                setSimulacao(null);
                setErroSimulacao(null);
              }}
            >
              <RotateCcw aria-hidden="true" />
              Voltar ao vivo
            </button>
          )}
          <button
            type="button"
            className="btn-outline"
            onClick={() => setSimulando((aberto) => !aberto)}
          >
            <SlidersHorizontal aria-hidden="true" />
            {simulando ? "Fechar simulação" : "Simular cenário"}
          </button>
        </div>
      </div>

      {simulando && (
        <form
          onSubmit={rodarSimulacao}
          className="grid grid-cols-1 md:grid-cols-4 gap-[12px] p-[14px] rounded-[12px] bg-[var(--fundo)] border border-[var(--borda)] items-end"
        >
          <label className="flex flex-col gap-[4px] text-[12px] text-[var(--texto-suave)]">
            Temperatura (°C)
            <input
              type="number"
              step="0.1"
              value={temp}
              onChange={(e) => setTemp(e.target.value)}
              className="h-[36px] px-[10px] rounded-[8px] border border-[var(--borda)] bg-white text-[13px] text-[var(--texto)]"
              required
            />
          </label>
          <label className="flex flex-col gap-[4px] text-[12px] text-[var(--texto-suave)]">
            Umidade do solo (%)
            <input
              type="number"
              step="1"
              min="0"
              max="100"
              value={umidSolo}
              onChange={(e) => setUmidSolo(e.target.value)}
              className="h-[36px] px-[10px] rounded-[8px] border border-[var(--borda)] bg-white text-[13px] text-[var(--texto)]"
              required
            />
          </label>
          <label className="flex flex-col gap-[4px] text-[12px] text-[var(--texto-suave)]">
            Umidade do ar (%)
            <input
              type="number"
              step="1"
              min="0"
              max="100"
              value={umidAr}
              onChange={(e) => setUmidAr(e.target.value)}
              className="h-[36px] px-[10px] rounded-[8px] border border-[var(--borda)] bg-white text-[13px] text-[var(--texto)]"
              required
            />
          </label>
          <button
            type="submit"
            className="h-[36px] px-[14px] rounded-[8px] bg-[var(--verde-800)] text-white text-[13px] font-medium hover:bg-[var(--verde-900)] transition-colors cursor-pointer"
          >
            Avaliar com IA
          </button>
        </form>
      )}

      {erro ? (
        <p className="empty" style={{ padding: "12px 0" }}>{erro}</p>
      ) : resultado ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-[16px] items-center">
          <div className="flex flex-col gap-[8px]">
            <div className="flex flex-wrap items-center gap-[10px]">
              <span
                className={`status ${resultado.deveRegar ? "status-atencao" : "status-saudavel"}`}
                style={{ fontWeight: 600 }}
              >
                <Droplets className="w-[13px] h-[13px]" aria-hidden="true" />
                {resultado.recomendacao}
              </span>
              <span className="text-[12px] text-[var(--texto-suave)]">
                Confiança: <strong>{Math.round(resultado.probabilidade * 100)}%</strong>
              </span>
            </div>
            <p className="text-[13px] text-[var(--texto)] leading-[1.5]">{resultado.motivo}</p>
          </div>

          <div className="flex flex-wrap gap-[10px]">
            <div className="px-[12px] py-[8px] rounded-[10px] bg-[var(--fundo)]">
              <small className="block text-[11px] text-[var(--texto-suave)]">Solo</small>
              <strong className="text-[14px]">{num(resultado.features.umidade_solo, 0)}%</strong>
            </div>
            <div className="px-[12px] py-[8px] rounded-[10px] bg-[var(--fundo)]">
              <small className="block text-[11px] text-[var(--texto-suave)]">Temp.</small>
              <strong className="text-[14px]">{num(resultado.features.temperatura)} °C</strong>
            </div>
            <div className="px-[12px] py-[8px] rounded-[10px] bg-[var(--fundo)]">
              <small className="block text-[11px] text-[var(--texto-suave)]">Ar</small>
              <strong className="text-[14px]">{num(resultado.features.umidade_ar, 0)}%</strong>
            </div>
            <div className="px-[12px] py-[8px] rounded-[10px] bg-[var(--fundo)]">
              <small className="block text-[11px] text-[var(--texto-suave)]">Evaporação</small>
              <strong className="text-[14px]">{num(resultado.features.indice_evaporacao, 2)}</strong>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
