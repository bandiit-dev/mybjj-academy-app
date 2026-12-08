# My BJJ Academy

O aplicativo iOS e Android usa Expo Router e telas React Native. A interface
consulta o Convex diretamente e autentica com a interface nativa do Clerk. Os
componentes usam a fonte Geist e as cores do portal, com navegação por abas,
listas virtualizadas, calendário do aparelho, câmera e seletor de fotos.

- **Alunos e responsáveis** consultam a agenda, registram ou removem presenças,
  acompanham graduação e mensalidades e alternam entre os perfis vinculados.
- **Professores** consultam aulas, alteram ocorrências, registram a sessão, ajustam
  presenças e consultam o histórico dos alunos e das aulas ministradas.
- **Administradores** também gerenciam alunos, professores, unidades, aulas,
  academia, mensalidades e cobranças. A assinatura da plataforma é de consulta
  no app. Alterações de assinatura e ações de privacidade ficam no portal web.

## Executar

Copie `.env.example` para `.env.local` e configure a URL do Convex e a chave
pública do Clerk do mesmo ambiente. Ative a integração do Convex no Clerk e
configure `CLERK_ISSUER_URL` no deployment correspondente do Convex. O token de
sessão deve ter a audiência `convex`. Use uma compilação nativa para carregar
a interface de autenticação do Clerk.

```sh
pnpm install --frozen-lockfile
cd apps/mobile
pnpm exec expo prebuild --platform ios --no-install
(cd ios && pod install)
pnpm ios --device "iPhone de Igor"
```

Para abrir sem o servidor Metro, execute
`pnpm ios --device "iPhone de Igor" --configuration Release --no-bundler`.
Para Android, configure o SDK do Android e execute `pnpm android --device`.
As pastas de projetos nativos são geradas pelo Expo Prebuild.
