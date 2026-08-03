# SalãoNoir — SaaS de Agendamento para Salão/Barbearia

## Problema original
App de agendamento e portfólio de serviços para salão de beleza, com login (Google + email/senha), escolha de horário, perfil do barbeiro e pagamento integrado (Stripe), modelo SaaS, containerizado (frontend + backend + banco).

## Arquitetura
- Frontend: React (CRA) + Tailwind + shadcn/ui + framer-motion. Tema "Tactical Noir" (dark #050505, dourado #D4AF37, Playfair Display + Manrope + JetBrains Mono).
- Backend: FastAPI + Motor (MongoDB async), JWT auth, Stripe.
- DB: MongoDB (coleções: users, services, barbers, appointments, payment_transactions).

## Personas
- Cliente: navega portfólio, agenda e paga.
- Barbeiro: vê sua agenda, conclui/cancela atendimentos.
- Admin (dono): gerencia serviços, barbeiros, vê estatísticas e todos os agendamentos.

## Implementado (2026-06)
- Auth: registro/login email+senha (JWT) e Google OAuth (Emergent) via /auth/google-session.
- Portfólio público: serviços e barbeiros (landing).
- Fluxo de agendamento wizard: serviço → barbeiro → data/hora (slots com disponibilidade real, evita overlap por duração) → pagamento Stripe (checkout hosted, BRL).
- Dashboards: cliente (meus agendamentos + cancelar), barbeiro (agenda), admin (stats + CRUD serviços/barbeiros + todos agendamentos).
- Pagamento: Stripe sandbox claimable, checkout inline price_data BRL, status polling + webhook.
- Seed: admin ocelio.bernardo@gmail.com / Admin@123 + 4 serviços + 3 barbeiros.
- Testado 100% backend (23 casos) + frontend E2E.

## Backlog (P1/P2)
- Associar conta de usuário "barbeiro" a um perfil de barbeiro (hoje admin cria perfis; vínculo user↔barber pendente).
- Notificações por e-mail/WhatsApp de confirmação e lembrete.
- Multi-tenant real (vários salões com painéis separados).
- Avaliações de clientes pós-atendimento.
- Migrar startup events para lifespan e google_session para httpx async.
