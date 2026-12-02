const paths = {
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  filter: <path d="M4 6h16M7 12h10m-7 6h4" />,
  menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />,
  bag: <><path d="M5 7h14l1 14H4L5 7Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  home: <><path d="m3 10 9-7 9 7v11h-6v-7H9v7H3V10Z" /></>,
  catalog: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  women: <><circle cx="12" cy="8" r="5" /><path d="M12 13v8m-3-3h6" /></>,
  men: <><circle cx="9.5" cy="14.5" r="5" /><path d="M13 11l7-7m-5 0h5v5" /></>,
  unisex: <><circle cx="12" cy="12" r="4" /><path d="M12 3v5m-2-2 2-3 2 3m4 6h3m-3-2 3 2-3 2M12 16v5m-3-2h6" /></>,
  truck: <><path d="M4 17H2V5h12v12m-6 0h8m-2-8h4l4 4v4h-2" /><circle cx="6" cy="17" r="2" /><circle cx="18" cy="17" r="2" /></>,
  shield: <><path d="M12 22s7-3.4 7-10V5l-7-3-7 3v7c0 6.6 7 10 7 10Z" /><path d="m9 12 2 2 4-4" /></>,
  droplet: <path d="M12 3s-6 7-6 12a6 6 0 0 0 12 0c0-5-6-12-6-12Z" />,
  package: <><path d="m12 3 9 4.5v9L12 21l-9-4.5v-9L12 3Z M3 7.5l9 4.5 9-4.5M12 12v9m-4.5-15.75 9 4.5" /></>,
  location: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  support: <path d="M4 13v-1a8 8 0 0 1 16 0v4a3 3 0 0 1-3 3h-3m-10-6h2a2 2 0 0 1 2 2v1a2 2 0 0 1-4 0v-3Zm16 0h-2a2 2 0 0 0-2 2v1a2 2 0 0 0 4 0v-3Z" />,
  telegram: <path d="m21 4-4 16-5-4-3 3v-5l8-6-10 5-4-2L21 4Z" />,
  gift: <><path d="M4 10h16v4H4zM6 14v7h12v-7M12 10v11" /><path d="M12 10c-4 0-6-1-6-3a2.5 2.5 0 0 1 5 0l1 3Zm0 0c4 0 6-1 6-3a2.5 2.5 0 0 0-5 0l-1 3Z" /></>,
  document: <path d="M6 3h8l4 4v14H6zM14 3v5h4m-9 4h6m-6 4h6" />,
  phone: <path d="M7 3H5a2 2 0 0 0-2 2c0 8.8 7.2 16 16 16a2 2 0 0 0 2-2v-2l-5-2-2 2a12 12 0 0 1-7-7l2-2-2-5Z" />,
  plus: <path d="M5 12h14m-7-7v14" />,
  minus: <path d="M5 12h14" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  trash: <><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></>,
  ticket: <path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Zm12 2v1m0 2v2m0 2v1" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
  edit: <path d="m15 5 4 4M4 20l4.5-1 12-12a2.8 2.8 0 0 0-4-4l-12 12L4 20Z" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
  arrow: <><path d="M4 12h16m-6-6 6 6-6 6" /></>,
}

function Icon({ name, className = '' }) {
  return (
    <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

export default Icon
