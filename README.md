# Portfólio | José Ribamar

Portfólio estático para apresentar experiência, projetos, tecnologias, GitHub Activity, certificados e contato profissional.

## Estrutura

- `index.html`: estrutura principal do site.
- `css/style.css`: estilos e responsividade.
- `js/script.js`: interações, GitHub API, formulário, modal de projetos e easter egg.
- `assets/`: ícones, imagens SVG dos projetos, favicon e imagem Open Graph.

## Rodar localmente

Como o projeto é estático, ele pode ser publicado diretamente em serviços como Vercel ou GitHub Pages. Para testar localmente com o comportamento mais próximo do deploy, use um servidor local:

```powershell
cd C:\Projetos\Profissional\portfolio
npx serve .
```

## Deploy

### Vercel

Importe esta pasta como projeto estático. O arquivo `vercel.json` já inclui configuração básica de cache para `assets/`.

### GitHub Pages

Publique o conteúdo desta pasta em um repositório e habilite Pages apontando para a branch principal.

## Formulário de contato

O formulário abre o aplicativo de e-mail do visitante com a mensagem preenchida para `ribamarcmuniz@gmail.com`. Em site estático, essa abordagem evita depender de serviços externos sem configuração própria.

## Pendências planejadas

- Substituir SVGs genéricos por imagens reais dos projetos.
- Conectar links reais de repositório e demonstração em cada projeto.
- Trocar a URL final de produção nas metas `og:url` caso o domínio mude.
