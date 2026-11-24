const paths = {
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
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
