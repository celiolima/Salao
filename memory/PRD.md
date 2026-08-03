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
- **Fase 1 (novas features):**
  - Perfil do Barbeiro vinculado à conta: admin informa e-mail da conta ao criar/editar barbeiro (link user_id); GET /barbers/me; barbeiro vê só a própria agenda (match user_id OU email).
  - Avaliações: cliente avalia (1-5 estrelas + comentário) só após 'concluido'; POST/GET /reviews; recalcula rating + review_count do barbeiro; badge "Avaliado ✓"; review_count exibido na landing.
- Testado 100% backend (23 + 16 casos) + frontend E2E (iteration_1, iteration_2).

## Backlog (P1/P2) — Fase 2 pendente
- Lembretes automáticos: e-mail (Resend, gerenciado) + WhatsApp (Twilio, requer credenciais + número aprovado); imediato (confirmação) + agendado (24h antes). PRECISA de playbooks integration_expert + credenciais Twilio.
- Multi-Salão (multi-tenant): cada salão com dono/admin próprio, barbeiros, serviços e página pública própria (/salao/{slug}). Mudança arquitetural grande (tenant_id em todas coleções).
- Migrar startup events para lifespan e google_session para httpx async.
