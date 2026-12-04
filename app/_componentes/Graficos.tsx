'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const compacto = (v: number) =>
  Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil` : String(v);
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const rotuloMes = (iso: string) => `${MESES[Number(iso.slice(5, 7)) - 1]}/${iso.slice(2, 4)}`;

export function FluxoCaixa({ dados }: { dados: { mes: string; entradas: number; saidas: number; retiradas: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={dados} margin={{ left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="mes" tickFormatter={rotuloMes} fontSize={11} />
        <YAxis tickFormatter={compacto} fontSize={11} width={56} />
        <Tooltip formatter={(v) => brl(Number(v))} labelFormatter={(l) => rotuloMes(String(l))} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="entradas" name="Entradas" fill="#047857" radius={[3, 3, 0, 0]} />
        <Bar dataKey="saidas" name="Saídas" fill="#1e40af" radius={[3, 3, 0, 0]} />
        <Bar dataKey="retiradas" name="Retiradas" fill="#d97706" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function BarrasHorizontais({ dados, cor = '#1e40af' }: { dados: { nome: string; total: number }[]; cor?: string }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, dados.length * 30 + 30)}>
      <BarChart data={dados} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" tickFormatter={compacto} fontSize={11} />
        <YAxis type="category" dataKey="nome" width={170} fontSize={11} interval={0}
          tickFormatter={(n: string) => (n.length > 26 ? `${n.slice(0, 25)}…` : n)} />
        <Tooltip formatter={(v) => brl(Number(v))} />
        <Bar dataKey="total" name="Total" fill={cor} radius={[0, 3, 3, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CurvaMensal({ dados }: { dados: { mes: string; total: number; acumulado: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={dados} margin={{ left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="mes" tickFormatter={rotuloMes} fontSize={11} />
        <YAxis yAxisId="m" tickFormatter={compacto} fontSize={11} width={56} />
        <YAxis yAxisId="a" orientation="right" tickFormatter={compacto} fontSize={11} width={56} />
        <Tooltip formatter={(v) => brl(Number(v))} labelFormatter={(l) => rotuloMes(String(l))} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line yAxisId="m" dataKey="total" name="No mês" stroke="#1e40af" strokeWidth={2} dot={false} />
        <Line yAxisId="a" dataKey="acumulado" name="Acumulado" stroke="#d97706" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
