-- 0001_cadastros.sql
-- Cadastros básicos. Postgres puro (Neon e PGlite). Nomes/descrições são
-- únicos para o ETL poder fazer upsert por texto (a planilha de origem não tem ids).

create extension if not exists pgcrypto;

create table fornecedor (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  tipo text check (tipo in ('PF', 'PJ')),
  documento text unique,              -- CPF/CNPJ só dígitos; null quando desconhecido
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table produto (
  id uuid primary key default gen_random_uuid(),
  descricao text not null unique,
  unidade text                         -- UN, M, M2, M3, KG, SC, L...
);

create table categoria (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique
);

-- Subcategoria do custo: ALVENARIA, HIDRAULICA, ELETRICA...
create table etapa (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique
);

create table obra (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,         -- ex.: OBCV_0001
  nome text not null,
  cliente text,
  endereco text,
  status text not null default 'em_andamento'
    check (status in ('planejada', 'em_andamento', 'concluida')),
  data_inicio date,
  data_fim date,
  orcamento numeric(14, 2) check (orcamento >= 0),
  orcamento_estimado boolean not null default false,
  criado_em timestamptz not null default now(),
  check (data_fim is null or data_inicio is null or data_fim >= data_inicio)
);

create table conta_bancaria (
  id uuid primary key default gen_random_uuid(),
  banco text not null,
  apelido text not null,
  unique (banco, apelido)
);

-- Quem paga a nota (empresa, sócio, caixa da obra...).
create table centro_pagador (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique
);

create table veiculo (
  id uuid primary key default gen_random_uuid(),
  descricao text not null unique
);

-- Login do app (NextAuth Credentials). Hash bcrypt; o seed usa pgcrypto.
create table usuario (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  senha_hash text not null,
  nome text,
  criado_em timestamptz not null default now()
);
