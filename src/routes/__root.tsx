import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import css from '../frontend/tema.css?url'
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width,initial-scale=1,viewport-fit=cover' },
      { title: 'Mangalelê · Batalha de frutas' },
      { name: 'theme-color', content: '#fff8e8' },
    ],
    links: [
      { rel: 'stylesheet', href: css },
      { rel: 'icon', href: '/cartas/6.svg' },
    ],
  }),
  component: () => (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  ),
})
