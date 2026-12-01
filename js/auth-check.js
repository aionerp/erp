// js/auth-check.js
// Verificação de autenticação e filtro de menu

document.addEventListener('DOMContentLoaded', () => {
    // Verificar se a página atual é index.html (login)
    const rawPath = window.location.pathname.replace(/\/+$/, '');
    const currentPage = rawPath.split('/').pop() || 'index.html';
    if (currentPage === 'index.html') {
        return;
    }
    
    const usuario = JSON.parse(sessionStorage.getItem('usuario'));
    
    if (!usuario) {
        console.log('Usuário não logado, redirecionando para login...');
        window.location.href = 'index.html';
        return;
    }

    // Validar permissão de página imediatamente para evitar bypass de URL
    const linksMapPaginas = {
        'dashboard.html': 'dashboard',
        'clientes.html': 'clientes',
        'produtos.html': 'produtos',
        'categorias.html': 'categorias',
        'estoque.html': 'estoque',
        'entradas.html': 'entradas',
        'saidas.html': 'saidas',
        'assinaturas.html': 'saidas',
        'fechamento.html': 'saidas',
        'fiado.html': 'saidas',
        'despesas.html': 'financeiro',
        'devolucoes.html': 'saidas',
        'fornecedores.html': 'fornecedores',
        'colaboradores.html': 'colaboradores',
        'comissoes.html': 'relatorios',
        'ordem-servico.html': 'ordens_servico',
        'agendamentos.html': 'dashboard',
        'mesas.html': 'saidas',
        'promocoes.html': 'saidas',
        'relatorios.html': 'relatorios',
        'usuarios.html': 'usuarios'
    };

    const moduloAtual = linksMapPaginas[currentPage];
    if (moduloAtual) {
        let podeVer = false;
        if (currentPage === 'estoque.html' || currentPage === 'produtos.html') {
            podeVer = verificarPermissaoUsuario(usuario, 'estoque', 'ver') || verificarPermissaoUsuario(usuario, 'produtos', 'ver');
        } else {
            podeVer = verificarPermissaoUsuario(usuario, moduloAtual, 'ver');
        }
        if (!podeVer) {
            console.warn(`Acesso negado para a página ${currentPage}. Redirecionando...`);
            const proximaPagina = obterPrimeiraPaginaPermitida(usuario);
            if (proximaPagina && proximaPagina !== currentPage) {
                window.location.href = proximaPagina;
            } else {
                window.location.href = 'index.html';
            }
            return;
        }
    }
    
    const userConfig = usuario.config_loja || {};
    const baseConfig = {
        habilitar_seriais: userConfig.habilitar_seriais !== undefined ? userConfig.habilitar_seriais : true,
        habilitar_agendamentos: userConfig.habilitar_agendamentos !== undefined ? userConfig.habilitar_agendamentos : true,
        habilitar_mesas: userConfig.habilitar_mesas !== undefined ? userConfig.habilitar_mesas : true,
        habilitar_lotes: userConfig.habilitar_lotes !== undefined ? userConfig.habilitar_lotes : true,
        habilitar_variacoes: userConfig.habilitar_variacoes !== undefined ? userConfig.habilitar_variacoes : false
    };
    const config = { ...baseConfig, ...(window.ENV?.FEATURES || window.ENV?.features || {}) };

    // Determinar o nome e subtítulo da empresa/loja ativa com prioridade multi-tenant (escopo de página)
    let currentCompanyName = 'MarceloMotos';
    let currentCompanySubtitle = 'Matriz';

    const activeCliStr = sessionStorage.getItem('active_client');
    let activeCli = null;
    if (activeCliStr) {
        try { activeCli = JSON.parse(activeCliStr); } catch(e){}
    }

    if (activeCli && activeCli.companyName) {
        currentCompanyName = activeCli.companyName;
        currentCompanySubtitle = activeCli.companySubtitle || currentCompanySubtitle;
    } else if (window.ENV?.COMPANY_NAME || window.ENV?.companyName) {
        currentCompanyName = window.ENV.COMPANY_NAME || window.ENV.companyName;
        currentCompanySubtitle = window.ENV.COMPANY_SUBTITLE || window.ENV.companySubtitle || currentCompanySubtitle;
    } else if (usuario.loja_nome && usuario.loja_nome !== 'Aion ERP') {
        currentCompanyName = usuario.loja_nome;
    }

    // === RECONSTRUIR SIDEBAR DINAMICAMENTE POR RECURSOS ATIVOS ===
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        // Determinar ícone da loja baseado nas verticais ativas
        let icone = '🏢';
        if (config.habilitar_seriais && !config.habilitar_agendamentos && !config.habilitar_mesas) icone = '🤖';
        else if (config.habilitar_agendamentos && !config.habilitar_seriais && !config.habilitar_mesas) icone = '📅';
        else if (config.habilitar_mesas && !config.habilitar_seriais && !config.habilitar_agendamentos) icone = '📋';
        else if (config.habilitar_lotes && !config.habilitar_mesas && !config.habilitar_seriais) icone = '🛒';
        else if (config.habilitar_variacoes) icone = '💍';
        
        // Injetar estilos customizados para os cabeçalhos de grupo e submenus
        const styleId = 'sidebar-accordion-styles';
        if (!document.getElementById(styleId)) {
            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
                .sidebar-group-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 10px 14px;
                    color: #64748B;
                    font-size: 11px;
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: 1px;
                    cursor: pointer;
                    user-select: none;
                    transition: all var(--transition-fast);
                    margin-top: 10px;
                    margin-bottom: 2px;
                    border-radius: var(--radius-sm);
                }
                .sidebar-group-header:hover {
                    color: #FFFFFF;
                    background: rgba(255, 255, 255, 0.06);
                }
                .sidebar-group-header.active {
                    color: #FFFFFF;
                }
                .sidebar-group-header .arrow {
                    font-size: 9px;
                    transition: transform 0.25s ease;
                    opacity: 0.7;
                }
                .sidebar-group-header.active .arrow {
                    transform: rotate(180deg);
                    opacity: 1;
                }
                .sidebar-subnav {
                    list-style: none;
                    padding-left: 12px !important;
                    margin: 0;
                    display: none;
                }
                .sidebar-subnav.open {
                    display: block;
                }
                .sidebar-subnav li a {
                    font-size: 13px !important;
                    padding: 8px 12px !important;
                    color: #94A3B8 !important;
                    transition: all var(--transition-fast) !important;
                }
                .sidebar-subnav li a:hover {
                    color: #FFFFFF !important;
                    background: rgba(255, 255, 255, 0.06) !important;
                    transform: translateX(3px) !important;
                }
                .sidebar-subnav li a.active {
                    background: #FFFFFF !important;
                    color: #0D1728 !important;
                    font-weight: 700 !important;
                    border-left: 4px solid #EB5E28 !important;
                    border-radius: 6px !important;
                    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15) !important;
                }
                .sidebar-subnav li a.active::after {
                    display: none !important;
                }
            `;
            document.head.appendChild(style);
        }

        // Labels específicas de segmento
        const labelProdutos = '📦 Serviços e Produtos';
        const labelVendas = '💳 PDV/Vendas';
        
        // Definição da estrutura do menu solicitada pelo usuário
        const menuStructure = [
            {
                type: 'link',
                label: '📊 Dashboard',
                href: 'dashboard.html',
                modulo: 'dashboard'
            },
            {
                type: 'group',
                label: '🏢 Empresa',
                items: [
                    { label: '🏢 Dados da Empresa', href: 'javascript:void(0)', onclick: 'abrirModalConfigLoja()', modulo: 'usuarios' },
                    { label: '👤 Usuários', href: 'usuarios.html', modulo: 'usuarios' },
                    { label: '📥 Importação de Dados', href: 'importacao.html', modulo: 'usuarios' }
                ]
            },
            {
                type: 'group',
                label: '👥 CRM',
                items: [
                    { label: '👥 Clientes', href: 'clientes.html', modulo: 'clientes' },
                    { label: '🏭 Fornecedores', href: 'fornecedores.html', modulo: 'fornecedores' },
                    { label: '👥 Colaboradores', href: 'colaboradores.html', modulo: 'colaboradores' }
                ]
            },
            {
                type: 'group',
                label: '📦 Suprimentos',
                items: [
                    { label: '📦 Estoque', href: 'estoque.html', modulo: 'estoque', modulos: ['estoque', 'produtos'] },

                    { label: '🏷️ Categorias', href: 'categorias.html', modulo: 'categorias' }
                ]
            },
            {
                type: 'group',
                label: '📥 Compras',
                items: [
                    { label: '📥 Entradas', href: 'entradas.html', modulo: 'entradas' },
                    { label: '🔄 Devoluções', href: 'devolucoes.html', modulo: 'saidas' }
                ]
            },
            {
                type: 'group',
                label: '💰 Faturamento',
                items: [
                    { label: labelVendas, href: 'saidas.html', modulo: 'saidas' },
                    { label: '🔄 Serviços Recorrentes', href: 'assinaturas.html', modulo: 'saidas' },
                    { label: '🎯 Ações Promocionais', href: 'promocoes.html', modulo: 'saidas' },
                    { label: '📅 Agendamento', href: 'agendamentos.html', modulo: 'dashboard', condicao: config.habilitar_agendamentos },
                    { label: '📋 Comanda/Serviço', href: 'mesas.html', modulo: 'saidas', condicao: config.habilitar_mesas }
                ]
            },
            {
                type: 'group',
                label: '💳 Financeiro',
                items: [
                    { label: '📋 Fiado e Contas a Receber', href: 'fiado.html', modulo: 'saidas' },
                    { label: '💵 Fechamento de Caixa', href: 'fechamento.html', modulo: 'saidas' },
                    { label: '💸 Despesas', href: 'despesas.html', modulo: 'financeiro' },
                    { label: '💸 Comissões a Pagar', href: 'comissoes.html', modulo: 'relatorios' }
                ]
            },
            {
                type: 'group',
                label: '📈 Relatórios',
                items: [
                    { label: '📊 Central de Relatórios', href: 'relatorios.html', modulo: 'relatorios' },
                    { label: '📦 Registro de Inventário', href: 'relatorios.html?tab=inventario', modulo: 'relatorios' }
                ]
            }
        ];

        let menuHtml = '';
        menuStructure.forEach((item, index) => {
            if (item.type === 'link') {
                const podeVer = verificarPermissaoUsuario(usuario, item.modulo, 'ver');
                if (podeVer) {
                    const isActive = currentPage === item.href;
                    menuHtml += `
                        <li>
                            <a href="${item.href}" class="${isActive ? 'active' : ''}">
                                ${item.label}
                            </a>
                        </li>
                    `;
                }
            } else if (item.type === 'group') {
                // Filtrar os itens permitidos e com condição ativa
                const visibleItems = item.items.filter(subItem => {
                    if (subItem.condicao === false) return false;
                    if (Array.isArray(subItem.modulos)) {
                        return subItem.modulos.some(m => verificarPermissaoUsuario(usuario, m, subItem.action || 'ver'));
                    }
                    return verificarPermissaoUsuario(usuario, subItem.modulo, subItem.action || 'ver');
                });
                
                if (visibleItems.length > 0) {
                    // Verificar se o item ativo está neste grupo
                    const isAnyActive = visibleItems.some(subItem => currentPage === subItem.href.split('?')[0]);
                    
                    const subItemsHtml = visibleItems.map(subItem => {
                        const isActive = subItem.href.includes('?') 
                            ? (currentPage + window.location.search) === subItem.href 
                            : (currentPage === subItem.href && !window.location.search.includes('tab='));
                        const clickAttr = subItem.onclick ? `onclick="${subItem.onclick}"` : '';
                        const hrefAttr = subItem.href;
                        return `
                            <li>
                                <a href="${hrefAttr}" ${clickAttr} class="${isActive ? 'active' : ''}">
                                    ${subItem.label}
                                </a>
                            </li>
                        `;
                    }).join('');
                    
                    menuHtml += `
                        <li class="sidebar-group-item">
                            <div class="sidebar-group-header ${isAnyActive ? 'active' : ''}" data-group-index="${index}">
                                <span>${item.label}</span>
                                <span class="arrow">▼</span>
                            </div>
                            <ul class="sidebar-subnav ${isAnyActive ? 'open' : ''}" id="subnav-${index}">
                                ${subItemsHtml}
                            </ul>
                        </li>
                    `;
                }
            }
        });


        sidebar.innerHTML = `
            <div class="sidebar-header" style="padding: 20px 16px; text-align: left; border-bottom: 1px solid rgba(255,255,255,0.08);">
                <div style="display: flex; align-items: center; gap: 11px;">
                    <div style="width: 38px; height: 38px; background: #0B0F14; border: 1px solid rgba(235, 94, 40, 0.45); border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; box-shadow: 0 4px 12px rgba(235, 94, 40, 0.18);">
                        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="#EB5E28" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M2 17L12 22L22 17" stroke="#FF8C61" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M2 12L12 17L22 12" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </div>
                    <div style="min-width: 0; flex: 1;">
                        <h2 style="font-size: 15.5px; font-weight: 800; color: #FFFFFF; margin: 0; display: flex; align-items: center; gap: 6px; letter-spacing: -0.2px;">
                            <span class="brand-text" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 132px;" title="${currentCompanyName}">${currentCompanyName}</span>
                            <span style="background: #EB5E28; color: #FFFFFF; font-size: 9.5px; padding: 2px 6px; border-radius: 4px; font-weight: 800; letter-spacing: 0.5px; flex-shrink: 0;">ERP</span>
                        </h2>
                        <div class="brand-subtitle" style="font-size: 11px; letter-spacing: 0.5px; color: #94A3B8; margin-top: 2px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                            ${currentCompanySubtitle}
                        </div>
                    </div>
                </div>
            </div>
            <ul class="sidebar-nav" style="overflow-y: auto; max-height: calc(100vh - 120px);">
                ${menuHtml}
            </ul>
        `;

        // Adicionar eventos de toggle para os cabeçalhos de grupo
        sidebar.querySelectorAll('.sidebar-group-header').forEach(header => {
            header.addEventListener('click', () => {
                const groupIndex = header.getAttribute('data-group-index');
                const subnav = document.getElementById(`subnav-${groupIndex}`);
                if (subnav) {
                    const isOpen = subnav.classList.contains('open');
                    if (isOpen) {
                        subnav.classList.remove('open');
                        header.classList.remove('active');
                    } else {
                        subnav.classList.add('open');
                        header.classList.add('active');
                    }
                }
            });
        });
    }

    // === DEFINIR TÍTULO DA PÁGINA COM NOME DO SISTEMA ===
    const cleanTitle = document.title.replace(' - Sistema de Estoque', '').replace(/^[^\s|]+\s*\|\s*/, '');
    document.title = `${currentCompanyName} | ${cleanTitle}`;
    
    // Mostrar informações do usuário & Avatar Modern SaaS
    const userNameElement = document.getElementById('userName');
    const userPerfilElement = document.getElementById('userPerfil');
    const userInfoWrapper = document.querySelector('.user-info');
    
    // Injetar Badge de Loja Ativa no Topo Direito (.user-info)
    if (userInfoWrapper && !document.getElementById('topBarStoreBadge')) {
        const storeBadge = document.createElement('div');
        storeBadge.id = 'topBarStoreBadge';
        storeBadge.className = 'topbar-store-badge';
        storeBadge.style.cssText = 'display: inline-flex; align-items: center; gap: 6px; background: rgba(235, 94, 40, 0.12); color: #EB5E28; border: 1px solid rgba(235, 94, 40, 0.32); padding: 5px 12px; border-radius: 8px; font-size: 12.5px; font-weight: 700; margin-right: 12px; white-space: nowrap;';
        storeBadge.innerHTML = `🏢 <span class="badge-store-name">${currentCompanyName}</span>${currentCompanySubtitle ? ` <span class="badge-store-subtitle" style="font-size: 10.5px; opacity: 0.8; font-weight: 500;">(${currentCompanySubtitle})</span>` : ''}`;
        storeBadge.title = `Loja Ativa: ${currentCompanyName} • ${currentCompanySubtitle}`;
        userInfoWrapper.prepend(storeBadge);
    }
    
    if (userNameElement) {
        userNameElement.textContent = usuario.nome || 'Usuário';
    }
    
    // Injetar Avatar Redondo com Iniciais
    if (userInfoWrapper && !document.getElementById('userAvatarCircle')) {
        const nomes = (usuario.nome || 'Aion User').trim().split(' ');
        const iniciais = (nomes.length > 1 ? nomes[0][0] + nomes[nomes.length - 1][0] : nomes[0].substring(0, 2)).toUpperCase();
        
        const avatarEl = document.createElement('div');
        avatarEl.id = 'userAvatarCircle';
        avatarEl.className = 'user-avatar';
        avatarEl.textContent = iniciais;
        avatarEl.title = usuario.nome || 'Perfil';
        
        if (userNameElement) {
            userInfoWrapper.insertBefore(avatarEl, userNameElement);
        } else {
            userInfoWrapper.prepend(avatarEl);
        }
    }

    if (userPerfilElement) {
        const perfilLabels = {
            admin: '👑 Administrador',
            gerente: '📊 Gerente',
            vendedor: '💰 Vendedor',
            tecnico: '🔧 Técnico',
            basico: '👤 Básico'
        };
        userPerfilElement.textContent = perfilLabels[usuario.perfil] || usuario.perfil || 'Usuário';
    }

    // === RELÓGIO EM TEMPO REAL E DATA NA BARRA SUPERIOR ===
    const topBar = document.querySelector('.top-bar');
    if (topBar && !document.getElementById('topBarClock')) {
        const clockContainer = document.createElement('div');
        clockContainer.id = 'topBarClock';
        clockContainer.className = 'top-bar-clock';
        
        const dateSpan = document.createElement('span');
        dateSpan.className = 'clock-date';
        
        const dividerSpan = document.createElement('span');
        dividerSpan.className = 'clock-divider';
        dividerSpan.textContent = '|';
        
        const timeSpan = document.createElement('span');
        timeSpan.className = 'clock-time';
        
        clockContainer.appendChild(dateSpan);
        clockContainer.appendChild(dividerSpan);
        clockContainer.appendChild(timeSpan);
        
        let ultimoDia = -1;
        const atualizarHorario = () => {
            const agora = new Date();
            const diaNum = agora.getDate();
            if (diaNum !== ultimoDia) {
                ultimoDia = diaNum;
                const dia = String(diaNum).padStart(2, '0');
                const mes = String(agora.getMonth() + 1).padStart(2, '0');
                const ano = agora.getFullYear();
                dateSpan.textContent = `📅 ${dia}/${mes}/${ano}`;
            }
            const horas = String(agora.getHours()).padStart(2, '0');
            const minutos = String(agora.getMinutes()).padStart(2, '0');
            const segundos = String(agora.getSeconds()).padStart(2, '0');
            timeSpan.textContent = `⏰ ${horas}:${minutos}:${segundos}`;
        };
        
        atualizarHorario();
        setInterval(atualizarHorario, 1000);
        
        const userInfoEl = document.querySelector('.user-info');
        if (userInfoEl) {
            topBar.insertBefore(clockContainer, userInfoEl);
        } else {
            topBar.appendChild(clockContainer);
        }
    }

    // === FILTRO DE COR (DARK / LIGHT MODE) ===
    const aplicarTemaGlobal = (tema) => {
        if (tema === 'dark') {
            document.documentElement.setAttribute('data-theme', 'dark');
            document.body?.classList.add('dark-theme');
        } else {
            document.documentElement.setAttribute('data-theme', 'light');
            document.body?.classList.remove('dark-theme');
        }
    };

    const userInfo = document.querySelector('.user-info');
    if (userInfo && !document.getElementById('btnThemeToggle')) {
        const btnTheme = document.createElement('button');
        btnTheme.id = 'btnThemeToggle';
        btnTheme.className = 'theme-toggle-btn';
        btnTheme.setAttribute('type', 'button');
        
        let temaAtual = localStorage.getItem('aion_theme') || 'light';
        aplicarTemaGlobal(temaAtual);
        
        btnTheme.innerHTML = temaAtual === 'dark' ? '☀️' : '🌙';
        btnTheme.title = temaAtual === 'dark' ? 'Modo Escuro Ativo (Clique para Modo Claro)' : 'Modo Claro Ativo (Clique para Modo Escuro)';
        
        btnTheme.addEventListener('click', () => {
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark' || document.body.classList.contains('dark-theme');
            const novoTema = isDark ? 'light' : 'dark';
            aplicarTemaGlobal(novoTema);
            try { localStorage.setItem('aion_theme', novoTema); } catch(e) {}
            btnTheme.innerHTML = novoTema === 'dark' ? '☀️' : '🌙';
            btnTheme.title = novoTema === 'dark' ? 'Modo Escuro Ativo (Clique para Modo Claro)' : 'Modo Claro Ativo (Clique para Modo Escuro)';
        });
        
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            userInfo.insertBefore(btnTheme, logoutBtn);
        } else {
            userInfo.appendChild(btnTheme);
        }
    }

    // === BOTÃO DADOS DA EMPRESA ===
    if (userInfo && !document.getElementById('btnConfigLoja') && (usuario.perfil === 'admin' || usuario.perfil === 'gerente')) {
        const btnConfig = document.createElement('button');
        btnConfig.id = 'btnConfigLoja';
        btnConfig.className = 'settings-btn';
        btnConfig.style.cssText = 'background:none; border:none; font-size:18px; cursor:pointer; color:var(--primary); margin-right: 12px; transition: transform 0.3s ease;';
        btnConfig.innerHTML = '⚙️';
        btnConfig.title = 'Dados da Empresa';
        
        btnConfig.addEventListener('mouseenter', () => btnConfig.style.transform = 'rotate(45deg)');
        btnConfig.addEventListener('mouseleave', () => btnConfig.style.transform = 'rotate(0deg)');
        
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            userInfo.insertBefore(btnConfig, logoutBtn);
        } else {
            userInfo.appendChild(btnConfig);
        }
        
        btnConfig.addEventListener('click', abrirModalConfigLoja);
    }
    
    // === LOGOUT CENTRALIZADO (Confirmação Única) ===
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.removeAttribute('onclick');
        const newLogoutBtn = logoutBtn.cloneNode(true);
        newLogoutBtn.removeAttribute('onclick');
        logoutBtn.parentNode.replaceChild(newLogoutBtn, logoutBtn);
        newLogoutBtn.addEventListener('click', window.executarLogout);
    }
    
    // === MENU TOGGLE & OVERLAY (TV, Computador, Notebook, Tablet e Celular) ===
    const sidebarEl = document.querySelector('.sidebar');
    const dashboardEl = document.querySelector('.dashboard');
    let sidebarOverlay = document.getElementById('sidebarOverlay');
    if (sidebarEl && !sidebarOverlay) {
        sidebarOverlay = document.createElement('div');
        sidebarOverlay.id = 'sidebarOverlay';
        sidebarOverlay.className = 'sidebar-overlay';
        sidebarOverlay.setAttribute('aria-hidden', 'true');
        document.body.appendChild(sidebarOverlay);
    }

    const isMobileOrTablet = () => window.innerWidth <= 1023;

    const atualizarTituloBotaoMenu = () => {
        const btn = document.getElementById('menuToggle');
        if (!btn) return;
        if (isMobileOrTablet()) {
            const aberta = sidebarEl?.classList.contains('open');
            btn.title = aberta ? 'Ocultar Menu Lateral' : 'Mostrar Menu Lateral';
            btn.setAttribute('aria-expanded', aberta ? 'true' : 'false');
        } else {
            const oculta = document.body.classList.contains('sidebar-collapsed') || dashboardEl?.classList.contains('pdv-modo-expandido');
            btn.title = oculta ? 'Mostrar Menu Lateral (Alt+M)' : 'Ocultar Menu Lateral para Ampliar Tela (Alt+M)';
            btn.setAttribute('aria-expanded', oculta ? 'false' : 'true');
        }
    };

    const sincronizarEstadoOverlay = () => {
        if (!sidebarEl) return;
        const estaAberta = isMobileOrTablet() && sidebarEl.classList.contains('open');
        if (sidebarOverlay) sidebarOverlay.classList.toggle('active', estaAberta);
        document.body.classList.toggle('sidebar-open', estaAberta);
        atualizarTituloBotaoMenu();
    };

    // Restaurar preferência de menu recolhido em TV / Computador / Notebook
    if (!isMobileOrTablet() && localStorage.getItem('aion_sidebar_collapsed') === 'true') {
        document.body.classList.add('sidebar-collapsed');
        dashboardEl?.classList.add('sidebar-collapsed');
        if (document.body.classList.contains('pagina-pdv')) {
            dashboardEl?.classList.add('pdv-modo-expandido');
        }
    }

    if (sidebarEl) {
        const obsSidebar = new MutationObserver(sincronizarEstadoOverlay);
        obsSidebar.observe(sidebarEl, { attributes: true, attributeFilter: ['class'] });
    }

    const fecharSidebarMobile = () => {
        if (sidebarEl) sidebarEl.classList.remove('open');
        sincronizarEstadoOverlay();
    };

    const alternarSidebarUniversal = (e) => {
        if (e) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
        if (!sidebarEl) return;

        if (isMobileOrTablet()) {
            // Comportamento Tablet e Celular: abre/fecha o menu retrátil com overlay
            sidebarEl.classList.toggle('open');
            sincronizarEstadoOverlay();
        } else {
            // Comportamento TV, Computador e Notebook: oculta/mostra a barra lateral e expande o conteúdo em 100% da tela
            const vaiOcultar = !document.body.classList.contains('sidebar-collapsed');
            document.body.classList.toggle('sidebar-collapsed', vaiOcultar);
            dashboardEl?.classList.toggle('sidebar-collapsed', vaiOcultar);

            // Compatibilidade com o modo expandido do PDV (saidas.html)
            if (document.body.classList.contains('pagina-pdv') && dashboardEl) {
                dashboardEl.classList.toggle('pdv-modo-expandido', vaiOcultar);
                const iconExp = document.getElementById('iconExpandir');
                const txtExp = document.getElementById('txtExpandir');
                if (iconExp) iconExp.textContent = vaiOcultar ? '🗗' : '⛶';
                if (txtExp) txtExp.textContent = vaiOcultar ? 'Restaurar Menu' : 'Expandir PDV';
                try { localStorage.setItem('aion_pdv_expandido', vaiOcultar ? 'true' : 'false'); } catch (err) {}
            }

            try { localStorage.setItem('aion_sidebar_collapsed', vaiOcultar ? 'true' : 'false'); } catch (err) {}
            atualizarTituloBotaoMenu();

            // Dispara evento resize após a transição para que gráficos (Chart.js) se ajustem automaticamente
            setTimeout(() => {
                window.dispatchEvent(new Event('resize'));
            }, 310);
        }
    };

    window.toggleSidebar = alternarSidebarUniversal;
    window.fecharSidebarMobile = fecharSidebarMobile;

    const menuToggle = document.getElementById('menuToggle');
    if (menuToggle) {
        menuToggle.removeAttribute('onclick');
        const newMenuToggle = menuToggle.cloneNode(true);
        newMenuToggle.removeAttribute('onclick');
        newMenuToggle.setAttribute('aria-label', 'Alternar visibilidade do menu lateral');
        menuToggle.parentNode.replaceChild(newMenuToggle, menuToggle);
        // Usa capture: true + stopImmediatePropagation para impedir que scripts de páginas específicas façam um segundo toggle no mesmo clique
        newMenuToggle.addEventListener('click', alternarSidebarUniversal, true);
        atualizarTituloBotaoMenu();
    }

    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', fecharSidebarMobile);
    }

    if (sidebarEl) {
        sidebarEl.querySelectorAll('.sidebar-nav a').forEach(link => {
            link.addEventListener('click', () => {
                if (isMobileOrTablet()) {
                    fecharSidebarMobile();
                }
            });
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && sidebarEl && sidebarEl.classList.contains('open')) {
            fecharSidebarMobile();
        } else if (e.altKey && (e.key === 'm' || e.key === 'M')) {
            e.preventDefault();
            alternarSidebarUniversal();
        }
    });

    window.addEventListener('resize', () => {
        if (!isMobileOrTablet() && sidebarEl && sidebarEl.classList.contains('open')) {
            fecharSidebarMobile();
        }
        atualizarTituloBotaoMenu();
    });
});

// =====================================================
// FUNÇÕES DE CONFIGURAÇÃO DADOS DA EMPRESA
// =====================================================

function abrirModalConfigLoja() {
    executarAberturaModalConfigLoja();
}

async function executarAberturaModalConfigLoja() {
    let usuario = JSON.parse(sessionStorage.getItem('usuario')) || {};
    let config = usuario.config_loja || {};

    // Sincronizar dados atualizados diretamente do banco de dados
    const client = (typeof supabaseClient !== 'undefined' && supabaseClient) ? supabaseClient : (window.supabaseClient || window.dbClient);
    if (client && usuario.loja_id) {
        try {
            const { data: dbConfigData } = await client
                .from('config_loja')
                .select('*')
                .eq('loja_id', usuario.loja_id)
                .maybeSingle();

            if (dbConfigData) {
                config = { ...config, ...dbConfigData };
                usuario.config_loja = config;
                sessionStorage.setItem('usuario', JSON.stringify(usuario));
            }
        } catch (e) {
            console.warn('Não foi possível sincronizar config_loja do banco:', e);
        }
    }

    let modal = document.getElementById('modalGlobalConfigLoja');
    if (modal) {
        modal.remove();
    }
    
    modal = document.createElement('div');
    modal.id = 'modalGlobalConfigLoja';
    modal.className = 'modal';
    modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:999999; padding:12px; box-sizing:border-box;';

    const termosHtml = `
        <div class="form-group" style="margin-bottom:12px;">
            <label style="display:block; font-size:12px; font-weight:600; margin-bottom:4px; color:#374151;">Garantia dos Produtos (Cupom)</label>
            <textarea id="cfgTermoGarantia" rows="5" placeholder="Termos de garantia para impressão no cupom" style="width:100%; padding:8px 12px; border:1px solid var(--border); border-radius:8px; font-size:13px; font-family:monospace; resize:vertical; box-sizing:border-box;"></textarea>
        </div>
        <div class="form-group" style="margin-bottom:12px;">
            <label style="display:block; font-size:12px; font-weight:600; margin-bottom:4px; color:#374151;">Política de Trocas (Cupom)</label>
            <textarea id="cfgTermoTroca" rows="4" placeholder="Política de trocas para impressão no cupom" style="width:100%; padding:8px 12px; border:1px solid var(--border); border-radius:8px; font-size:13px; font-family:monospace; resize:vertical; box-sizing:border-box;"></textarea>
        </div>
    `;

    modal.innerHTML = `
        <div class="modal-content" style="background:#fff; padding:20px; border-radius:12px; width:100%; max-width:500px; max-height:92dvh; display:flex; flex-direction:column; box-shadow:0 10px 30px rgba(0,0,0,0.3); position:relative; animation:fadeInUp 0.3s ease; box-sizing:border-box; font-family:inherit;">
            <div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; border-bottom:1px solid #eee; padding-bottom:10px; gap:8px;">
                <h2 style="font-size:clamp(15px, 4vw, 18px); font-weight:700; color:var(--dark); margin:0;">🏢 Dados da Empresa - ${window.ENV?.COMPANY_NAME || usuario.loja_nome || 'Aion ERP'}</h2>
                <span class="close-config close" style="cursor:pointer; font-size:24px; font-weight:bold; color:var(--gray); min-width:36px; min-height:36px; display:inline-flex; align-items:center; justify-content:center;">&times;</span>
            </div>
            <div class="modal-body" style="max-height: calc(90dvh - 150px); overflow-y: auto; padding-right: 5px; flex:1;">
                <form id="formGlobalConfigLoja">
                    <div class="form-group" style="margin-bottom:12px;">
                        <label style="display:block; font-size:12px; font-weight:600; margin-bottom:4px; color:#374151;">Nome (Razão Social)</label>
                        <input type="text" id="cfgRazao" style="width:100%; padding:8px 12px; border:1px solid var(--border); border-radius:8px; font-size:14px; box-sizing:border-box;">
                    </div>
                    <div class="form-group" style="margin-bottom:12px;">
                        <label style="display:block; font-size:12px; font-weight:600; margin-bottom:4px; color:#374151;">Nome Fantasia</label>
                        <input type="text" id="cfgNome" style="width:100%; padding:8px 12px; border:1px solid var(--border); border-radius:8px; font-size:14px; box-sizing:border-box;">
                    </div>
                    <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
                        <div class="form-group">
                            <label style="display:block; font-size:12px; font-weight:600; margin-bottom:4px; color:#374151;">CNPJ</label>
                            <input type="text" id="cfgCnpj" inputmode="numeric" style="width:100%; padding:8px 12px; border:1px solid var(--border); border-radius:8px; font-size:14px; box-sizing:border-box;">
                        </div>
                        <div class="form-group">
                            <label style="display:block; font-size:12px; font-weight:600; margin-bottom:4px; color:#374151;">Telefone</label>
                            <input type="tel" id="cfgTelefone" inputmode="tel" style="width:100%; padding:8px 12px; border:1px solid var(--border); border-radius:8px; font-size:14px; box-sizing:border-box;">
                        </div>
                    </div>
                    <div class="form-group" style="margin-bottom:12px;">
                        <label style="display:block; font-size:12px; font-weight:600; margin-bottom:4px; color:#374151;">Endereço da Empresa (Saída no cupom)</label>
                        <input type="text" id="cfgEndereco" style="width:100%; padding:8px 12px; border:1px solid var(--border); border-radius:8px; font-size:14px; box-sizing:border-box;">
                    </div>
                    ${termosHtml}
                </form>
            </div>
            <div class="modal-footer" style="display:flex; justify-content:flex-end; gap:10px; border-top:1px solid #eee; padding-top:12px; margin-top:12px; flex-wrap:wrap;">
                <button class="btn-warning" id="btnFecharConfig" style="padding:10px 16px; border-radius:8px; border:none; cursor:pointer; font-weight:600; background:#f3f4f6; color:#4b5563;">Cancelar</button>
                <button class="btn-primary" id="btnSalvarConfigLoja" style="padding:10px 16px; border-radius:8px; border:none; cursor:pointer; font-weight:600; background:var(--primary); color:#fff;">Salvar</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    
    modal.querySelector('.close-config').addEventListener('click', () => modal.style.display = 'none');
    document.getElementById('btnFecharConfig').addEventListener('click', () => modal.style.display = 'none');
    document.getElementById('btnSalvarConfigLoja').addEventListener('click', salvarConfigLojaMaster);

    document.getElementById('cfgNome').value = config.nome_fantasia || usuario.loja_nome || '';
    document.getElementById('cfgRazao').value = config.razao_social || '';
    document.getElementById('cfgCnpj').value = config.cnpj || '';
    document.getElementById('cfgTelefone').value = config.telefone || '';
    document.getElementById('cfgEndereco').value = config.endereco || '';
    
    if (document.getElementById('cfgTermoGarantia')) {
        document.getElementById('cfgTermoGarantia').value = config.termo_garantia || '';
    }
    if (document.getElementById('cfgTermoTroca')) {
        document.getElementById('cfgTermoTroca').value = config.termo_troca || '';
    }
    
    modal.style.display = 'flex';
}

async function salvarConfigLojaMaster() {
    const usuario = JSON.parse(sessionStorage.getItem('usuario'));
    if (!usuario) return;
    
    const client = (typeof supabaseClient !== 'undefined' && supabaseClient) ? supabaseClient : (window.supabaseClient || window.dbClient);
    if (!client) {
        mostrarNotificacao('Cliente do banco de dados não encontrado.', 'error');
        return;
    }

    const btn = document.getElementById('btnSalvarConfigLoja');
    btn.disabled = true;
    btn.textContent = 'Salvando...';
    
    const nome = document.getElementById('cfgNome').value.trim();
    const razao = document.getElementById('cfgRazao').value.trim();
    const cnpj = document.getElementById('cfgCnpj').value.trim();
    const tel = document.getElementById('cfgTelefone').value.trim();
    const endereco = document.getElementById('cfgEndereco').value.trim();
    const termoGarantia = document.getElementById('cfgTermoGarantia') ? document.getElementById('cfgTermoGarantia').value.trim() : '';
    const termoTroca = document.getElementById('cfgTermoTroca') ? document.getElementById('cfgTermoTroca').value.trim() : '';
    
    const updateData = {
        nome_fantasia: nome,
        razao_social: razao,
        cnpj: cnpj,
        telefone: tel,
        endereco: endereco,
        termo_garantia: termoGarantia,
        termo_troca: termoTroca
    };
    
    try {
        const lojaId = usuario.loja_id;
        if (!lojaId) {
            throw new Error('Loja do usuário não identificada na sessão.');
        }

        const { data: updatedConfig, error: errConfig } = await client
            .from('config_loja')
            .update(updateData)
            .eq('loja_id', lojaId)
            .select();

        if (errConfig) throw errConfig;

        let savedConfig = Array.isArray(updatedConfig) ? updatedConfig[0] : updatedConfig;
        if (!savedConfig) {
            const { data: insertedConfig, error: errInsertConfig } = await client
                .from('config_loja')
                .insert([{ loja_id: lojaId, ...updateData }])
                .select();
            if (errInsertConfig) throw errInsertConfig;
            savedConfig = Array.isArray(insertedConfig) ? insertedConfig[0] : insertedConfig;
        }

        const { error: errLoja } = await client
            .from('lojas')
            .update({ nome: nome })
            .eq('id', lojaId);

        if (errLoja) throw errLoja;

        usuario.loja_nome = nome;
        usuario.config_loja = {
            ...(usuario.config_loja || {}),
            ...(savedConfig || updateData)
        };
        sessionStorage.setItem('usuario', JSON.stringify(usuario));
        
        mostrarNotificacao('Dados da empresa atualizados com sucesso!', 'success');
        document.getElementById('modalGlobalConfigLoja').style.display = 'none';
        
        setTimeout(() => {
            window.location.reload();
        }, 800);
        
    } catch (e) {
        console.error('Erro ao salvar configurações:', e);
        mostrarNotificacao('Erro ao salvar configurações: ' + (e.message || e), 'error');
        btn.disabled = false;
        btn.textContent = 'Salvar';
    }
}

// =====================================================
// FUNÇÃO PARA FILTRAR MENU POR PERMISSÃO
// =====================================================

function filtrarMenuPorPermissao(usuario) {
    const linksMap = {
        'dashboard.html': 'dashboard',
        'clientes.html': 'clientes',
        'produtos.html': 'produtos',
        'categorias.html': 'categorias',
        'estoque.html': 'estoque',
        'entradas.html': 'entradas',
        'saidas.html': 'saidas',
        'fechamento.html': 'saidas',
        'despesas.html': 'financeiro',
        'devolucoes.html': 'saidas',
        'fornecedores.html': 'fornecedores',
        'colaboradores.html': 'colaboradores',
        'comissoes.html': 'relatorios',
        'ordem-servico.html': 'ordens_servico',
        'agendamentos.html': 'dashboard',
        'mesas.html': 'saidas',
        'relatorios.html': 'relatorios',
        'usuarios.html': 'usuarios'
    };
    
    const links = document.querySelectorAll('.sidebar-nav a');
    
    links.forEach(link => {
        const href = link.getAttribute('href');
        const modulo = linksMap[href];
        
        if (modulo) {
            let podeVer = false;
            if (href === 'estoque.html') {
                podeVer = verificarPermissaoUsuario(usuario, 'estoque', 'ver') || verificarPermissaoUsuario(usuario, 'produtos', 'ver');
            } else {
                podeVer = verificarPermissaoUsuario(usuario, modulo, 'ver');
            }
            
            if (!podeVer) {
                link.style.display = 'none';
                link.parentElement.style.display = 'none';
            } else {
                link.style.display = 'flex';
                link.parentElement.style.display = 'block';
            }
        }
    });
}

// =====================================================
// FUNÇÃO PARA VERIFICAR PERMISSÃO DO USUÁRIO
// =====================================================

function verificarPermissaoUsuario(usuario, modulo, acao = 'ver') {
    if (!usuario) return false;
    
    // Admin tem acesso total
    if (usuario.perfil === 'admin') return true;
    
    // Verificar permissões do usuário
    const permissoes = usuario.permissoes || {};
    
    // Se não tiver permissões definidas, usar fallback por perfil
    if (Object.keys(permissoes).length === 0) {
        const permissoesFallback = {
            gerente: {
                dashboard: { ver: true },
                clientes: { ver: true, criar: true, editar: true, excluir: false },
                produtos: { ver: true, criar: true, editar: true, excluir: false },
                categorias: { ver: true, criar: false, editar: false, excluir: false },
                estoque: { ver: true, ajustar: true },
                entradas: { ver: true, criar: true, excluir: false },
                saidas: { ver: true, criar: true, cancelar: true, ver_vendas_outros: true },
                fornecedores: { ver: true, criar: true, editar: true, excluir: false },
                ordens_servico: { ver: true, criar: true, editar: true, excluir: false },
                colaboradores: { ver: true, criar: true, editar: true, excluir: false },
                financeiro: { ver: true, criar: true, editar: true, excluir: false },
                relatorios: { ver: true, exportar: true },
                usuarios: { ver: false, criar: false, editar: false, excluir: false }
            },
            vendedor: {
                dashboard: { ver: true },
                clientes: { ver: true, criar: true, editar: true, excluir: false },
                produtos: { ver: true, criar: false, editar: false, excluir: false },
                categorias: { ver: false },
                estoque: { ver: true, ajustar: false },
                entradas: { ver: false },
                saidas: { ver: true, criar: true, cancelar: false, ver_vendas_outros: false },
                fornecedores: { ver: false },
                ordens_servico: { ver: false },
                colaboradores: { ver: false },
                financeiro: { ver: false },
                relatorios: { ver: false },
                usuarios: { ver: false }
            },
            tecnico: {
                dashboard: { ver: true },
                clientes: { ver: true, criar: true, editar: true, excluir: false },
                produtos: { ver: true, criar: false, editar: false, excluir: false },
                categorias: { ver: false },
                estoque: { ver: false },
                entradas: { ver: false },
                saidas: { ver: false, criar: false, cancelar: false, ver_vendas_outros: false },
                fornecedores: { ver: false },
                ordens_servico: { ver: true, criar: true, editar: true, excluir: false },
                colaboradores: { ver: false },
                financeiro: { ver: false },
                relatorios: { ver: false },
                usuarios: { ver: false }
            },
            basico: {
                dashboard: { ver: false },
                clientes: { ver: true, criar: false, editar: false, excluir: false },
                produtos: { ver: true, criar: false, editar: false, excluir: false },
                categorias: { ver: false },
                estoque: { ver: false },
                entradas: { ver: false },
                saidas: { ver: false, criar: false, cancelar: false, ver_vendas_outros: false },
                fornecedores: { ver: false },
                ordens_servico: { ver: false },
                colaboradores: { ver: false },
                financeiro: { ver: false },
                relatorios: { ver: false },
                usuarios: { ver: false }
            }
        };
        
        const perfilPermissoes = permissoesFallback[usuario.perfil] || permissoesFallback.basico;
        return perfilPermissoes[modulo]?.[acao] || false;
    }
    
    return permissoes[modulo]?.[acao] || false;
}

// =====================================================
// FUNÇÃO GLOBAL PARA VERIFICAR PERMISSÃO
// =====================================================

function verificarPermissao(modulo, acao = 'ver') {
    const usuario = JSON.parse(sessionStorage.getItem('usuario'));
    return verificarPermissaoUsuario(usuario, modulo, acao);
}

// Exportações globais para uso nas páginas e menus
window.abrirModalConfigLoja = abrirModalConfigLoja;
window.verificarPermissao = verificarPermissao;
window.verificarPermissaoUsuario = verificarPermissaoUsuario;