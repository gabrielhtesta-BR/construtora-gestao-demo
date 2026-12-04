-- seed_base.sql — usuário de demonstração (admin@example.com / demo1234).
-- Rodar depois das migrações. Idempotente.
insert into usuario (email, senha_hash, nome)
values ('admin@example.com', crypt('demo1234', gen_salt('bf')), 'Administrador')
on conflict (email) do nothing;
