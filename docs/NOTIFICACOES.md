# Notificações — o que funciona e o que não funciona

| Tipo | Como funciona | Requisitos |
|---|---|---|
| Resumo diário e semanal | Criados na caixa de notificações da aplicação (ícone do sino) quando abres o painel. Baseados só nos teus registos; não são criados se não houver hábitos programados. | Nenhum |
| Lembretes por hora | Mostrados pelo sistema (via service worker) **enquanto o HABITPRO estiver aberto** num separador ou como aplicação instalada activa. | Permissão de notificações; lembretes activos em Definições |
| Fim da sessão de foco | Notificação local ao terminar o temporizador. | Permissão de notificações |
| Push com a aplicação fechada | **Não implementado nesta versão.** | — |

Porque não há push em segundo plano: exigiria chaves VAPID, armazenamento de subscrições e um processo agendado no servidor a cada minuto (o plano gratuito da Vercel não permite cron com essa frequência). No iOS, o Web Push só funciona com a PWA instalada no ecrã principal (iOS 16.4+). Fica como evolução futura documentada.

Desactivar: *Definições → Notificações* (ou bloquear no navegador).
