
// js/relatorios.js
// Sistema de Relatórios - VERSÃO CORRIGIDA

let chartVendasMes = null;
let chartTopProdutos = null;
let chartFaturamento = null;
let chartLucroObj = null;
let chartComparativoDespesas = null;
let chartCategoriasDespesas = null;

// Flag para controle de carregamento
let dadosCarregados = {
    movimento: false,
    faturamento: false,
    vendas: false,
    lucro: false,
    descontos: false,
    despesas: false,
    inventario: false,
    fechamento: false
};

// Variáveis para armazenar dados brutos para exportação
let dadosExportacao = {
    movimento: null,
    faturamento: null,
    vendas: null,
    lucro: null,
    descontos: null,
    despesas: null,
    inventario: null
};

// Helper: identifica se a venda foi na modalidade fiado
function ehVendaFiado(formaPagamento) {
    if (!formaPagamento) return false;
    const fp = String(formaPagamento).toLowerCase();
    return fp.includes('a pagar') || fp.includes('(f)');
}

// Helper: identifica de forma infalível se um registro foi cancelado/estornado
function isRegistroCancelado(obj) {
    if (!obj) return false;
    if (obj.cancelado === true || obj.cancelado === 'true' || obj.cancelado === 't' || obj.cancelado === 1 || obj.cancelado === '1') return true;
    if (obj.status === 'cancelado' || obj.status === 'cancelada') return true;
    if (obj.cancelado_em) return true;
    return false;
}

document.addEventListener('DOMContentLoaded', () => {
    const usuario = JSON.parse(sessionStorage.getItem('usuario'));
    if (!usuario) {
        window.location.href = 'index.html';
        return;
    }
    
    if (!temPermissao('relatorios', 'ver')) {
        document.querySelector('.content').innerHTML = `
            <div style="text-align: center; padding: 50px;">
                <h2>🔒 Acesso Negado</h2>
                <p>Você não tem permissão para acessar esta página.</p>
                <button class="btn-primary" onclick="window.location.href='dashboard.html'">Voltar ao Dashboard</button>
            </div>
        `;
        return;
    }
    
    document.getElementById('userName').textContent = usuario.nome || 'Usuário';
    const perfilLabels = {
        admin: '👑 Administrador',
        gerente: '📊 Gerente',
        vendedor: '💰 Vendedor',
        tecnico: '🔧 Técnico',
        basico: '👤 Básico'
    };
    document.getElementById('userPerfil').textContent = perfilLabels[usuario.perfil] || usuario.perfil || 'Usuário';
    
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn && typeof window.fazerLogout === 'function') {
        logoutBtn.addEventListener('click', window.fazerLogout);
    }
    
    document.getElementById('menuToggle').addEventListener('click', () => {
        document.querySelector('.sidebar').classList.toggle('open');
    });
    
    // Data padrão (horário de Brasília para evitar virada antecipada em UTC)
    const hoje = (() => {
        try {
            const parts = new Date().toLocaleDateString('pt-BR', {
                timeZone: 'America/Sao_Paulo',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).split('/');
            return `${parts[2]}-${parts[1]}-${parts[0]}`;
        } catch (e) {
            return new Date().toISOString().split('T')[0];
        }
    })();
    if (document.getElementById('movimentoDataInicio')) document.getElementById('movimentoDataInicio').value = hoje;
    if (document.getElementById('movimentoDataFim')) document.getElementById('movimentoDataFim').value = hoje;
    if (document.getElementById('movimentoData')) document.getElementById('movimentoData').value = hoje;

    const trintaDiasAtras = new Date();
    trintaDiasAtras.setDate(trintaDiasAtras.getDate() - 30);
    const trintaDiasAtrasStr = trintaDiasAtras.toISOString().split('T')[0];
    
    if (document.getElementById('colabDataInicio')) document.getElementById('colabDataInicio').value = trintaDiasAtrasStr;
    if (document.getElementById('colabDataFim')) document.getElementById('colabDataFim').value = hoje;
    if (document.getElementById('faturamentoDataInicio')) document.getElementById('faturamentoDataInicio').value = trintaDiasAtrasStr;
    if (document.getElementById('faturamentoDataFim')) document.getElementById('faturamentoDataFim').value = hoje;
    if (document.getElementById('lucroDataInicio')) document.getElementById('lucroDataInicio').value = trintaDiasAtrasStr;
    if (document.getElementById('lucroDataFim')) document.getElementById('lucroDataFim').value = hoje;
    if (document.getElementById('descontosDataInicio')) document.getElementById('descontosDataInicio').value = trintaDiasAtrasStr;
    if (document.getElementById('descontosDataFim')) document.getElementById('descontosDataFim').value = hoje;
    if (document.getElementById('despesasDataInicio')) document.getElementById('despesasDataInicio').value = trintaDiasAtrasStr;
    if (document.getElementById('despesasDataFim')) document.getElementById('despesasDataFim').value = hoje;
    
    // Verificar se há aba pré-selecionada via sessionStorage ou parâmetro na URL
    const urlParams = new URLSearchParams(window.location.search);
    const tabUrl = urlParams.get('tab');
    const abaPreSelecionada = sessionStorage.getItem('abrir_aba_relatorio') || tabUrl;
    if (sessionStorage.getItem('abrir_aba_relatorio')) {
        sessionStorage.removeItem('abrir_aba_relatorio');
    }
    if (abaPreSelecionada) {
        setTimeout(() => {
            if (typeof abrirAba === 'function') abrirAba(abaPreSelecionada);
        }, 100);
    }

    // Inicializar
    inicializarFiltrosUsuario().then(() => {
        carregarDashboard();
        carregarRegistroInventario();
        carregarMovimentoDiario();
        carregarFaturamento();
        carregarVendasProduto();
        carregarComissoesColaborador();
        carregarRelatorioLucro();
        carregarRelatorioDescontos();
        carregarRelatorioDespesas();
    });
});

// =====================================================
// INICIALIZAR FILTROS DE USUÁRIO
// =====================================================

async function inicializarFiltrosUsuario() {
    const usuarioLogado = JSON.parse(sessionStorage.getItem('usuario'));
    const verOutros = temPermissao('saidas', 'ver_vendas_outros');

    const selMovimento = document.getElementById('filtroUsuarioMovimento');
    const selFaturamento = document.getElementById('filtroUsuarioFaturamento');
    const selVendas = document.getElementById('filtroUsuarioVendas');

    if (!verOutros) {
        if (selMovimento) selMovimento.style.display = 'none';
        if (selFaturamento) selFaturamento.style.display = 'none';
        if (selVendas) selVendas.style.display = 'none';
        return;
    }

    try {
        const { data: users, error } = await supabaseClient
            .from('usuarios')
            .select('id, nome')
            .eq('ativo', true)
            .order('nome', { ascending: true });

        if (error) throw error;

        const preencherSelect = (selectEl) => {
            if (!selectEl) return;
            selectEl.innerHTML = '<option value="todos">Todos os Usuários</option>';
            users.forEach(u => {
                selectEl.innerHTML += `<option value="${u.id}">${u.nome}</option>`;
            });
            selectEl.style.display = 'inline-block';
        };

        preencherSelect(selMovimento);
        preencherSelect(selFaturamento);
        preencherSelect(selVendas);

    } catch (err) {
        console.error('Erro ao carregar usuários para filtro:', err);
    }
}

// =====================================================
// FUNÇÕES DE ABAS
// =====================================================

function abrirAba(tabId) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === `tab-${tabId}`);
    });

    if (tabId === 'inventario' && (!dadosCarregados.inventario || produtosInventarioRaw.length === 0)) {
        carregarRegistroInventario();
    }

    if (tabId === 'fechamento' && window.RelatorioFechamentoCaixa) {
        if (!dadosCarregados.fechamento) {
            dadosCarregados.fechamento = true;
            window.RelatorioFechamentoCaixa.mount('fechamentoRelatorioMount');
        } else {
            window.RelatorioFechamentoCaixa.carregarDados();
        }
    }
}

// =====================================================
// DASHBOARD
// =====================================================

async function carregarDashboard() {
    try {
        const podeExportar = temPermissao('relatorios', 'exportar');
        const usuarioLogado = JSON.parse(sessionStorage.getItem('usuario'));
        const verOutros = temPermissao('saidas', 'ver_vendas_outros');

        let qVendas = supabaseClient.from('saidas').select('id, total, forma_pagamento').eq('cancelado', false);
        let qSaidasRes = supabaseClient.from('saidas').select('id, total, data, forma_pagamento').eq('cancelado', false);
        let qVendasMes = supabaseClient.from('saidas').select('data, total, forma_pagamento').eq('cancelado', false).order('data', { ascending: true });
        let qSaidaItens = supabaseClient.from('saida_itens').select('quantidade, produtos(nome)');
        let qFiadoPags = supabaseClient.from('contas_receber_pagamentos').select('id, saida_id, conta_receber_id, valor_pago, data_pagamento, cancelado, cancelado_em, tipo_operacao');
        let qContas = supabaseClient.from('contas_receber').select('id, saida_id, status');

        if (!verOutros) {
            qVendas = qVendas.eq('usuario_id', usuarioLogado.id);
            qSaidasRes = qSaidasRes.eq('usuario_id', usuarioLogado.id);
            qVendasMes = qVendasMes.eq('usuario_id', usuarioLogado.id);
            qFiadoPags = qFiadoPags.eq('usuario_id', usuarioLogado.id);

            // Obter os IDs de saídas do usuário logado
            const { data: saidasUsuario } = await supabaseClient
                .from('saidas')
                .select('id, cancelado, cancelado_em')
                .eq('usuario_id', usuarioLogado.id)
                .eq('cancelado', false);
            const ids = saidasUsuario ? saidasUsuario.map(s => s.id) : [];
            if (ids.length > 0) {
                qSaidaItens = qSaidaItens.in('saida_id', ids);
            } else {
                qSaidaItens = qSaidaItens.in('saida_id', [-1]);
            }
        }

        const [vendasRes, entradasRes, despesasRes, saidasRes, clientesRes, produtosRes, fiadoPagsRes, contasRes] = await Promise.all([
            qVendas,
            supabaseClient.from('entradas').select('total, observacao'),
            supabaseClient.from('despesas').select('valor'),
            qSaidasRes,
            supabaseClient.from('clientes').select('id', { count: 'exact' }).eq('ativo', true),
            supabaseClient.from('produtos').select('id', { count: 'exact' }).eq('ativo', true),
            qFiadoPags,
            qContas
        ]);

        const idsSaidasCanceladas = new Set(
            (saidasRes.data || []).concat(vendasRes.data || [])
                .filter(s => isRegistroCancelado(s))
                .map(s => s.id)
        );
        const idsContasCanceladas = new Set(
            (contasRes.data || [])
                .filter(c => isRegistroCancelado(c))
                .map(c => {
                    if (c.saida_id) idsSaidasCanceladas.add(c.saida_id);
                    return c.id;
                })
        );
        
        // Vendas diretas (excluindo fiado e canceladas)
        const totalVendasDiretas = (vendasRes.data || [])
            .filter(v => !isRegistroCancelado(v) && !idsSaidasCanceladas.has(v.id) && !ehVendaFiado(v.forma_pagamento))
            .reduce((sum, v) => sum + (Number(v.total) || 0), 0);

        const fiadoPagsValidos = (fiadoPagsRes.data || []).filter(p => {
            if (isRegistroCancelado(p)) return false;
            if (p.tipo_operacao === 'venda_realizada' || p.tipo_operacao === 'estorno') return false;
            if (p.saida_id && idsSaidasCanceladas.has(p.saida_id)) return false;
            const idConta = p.conta_receber_id || p.contas_receber_id;
            if (idConta && idsContasCanceladas.has(idConta)) return false;
            return true;
        });

        const totalBaixasFiado = fiadoPagsValidos.reduce((sum, p) => sum + (Number(p.valor_pago) || 0), 0);

        const totalVendas = totalVendasDiretas + totalBaixasFiado;

        // Filtrar eventuais devoluções legadas inseridas em entradas para não distorcer compras
        const totalEntradas = entradasRes.data
            ?.filter(e => !e.observacao?.includes('Série: Dev') && !e.observacao?.includes('Devolu'))
            .reduce((sum, e) => sum + (Number(e.total) || 0), 0) || 0;
        const totalDespesas = despesasRes.data?.reduce((sum, d) => sum + (Number(d.valor) || 0), 0) || 0;
        
        const vendasValidasDiretas = (saidasRes.data || []).filter(s => !ehVendaFiado(s.forma_pagamento) && (Number(s.total) || 0) > 0);
        const totalSaidas = vendasValidasDiretas.length + fiadoPagsValidos.length;
        const totalClientes = clientesRes.count || 0;
        const totalProdutos = produtosRes.count || 0;
        
        const ticketMedio = totalSaidas > 0 ? totalVendas / totalSaidas : 0;
        const resultadoLiquido = totalVendas - totalEntradas - totalDespesas;
        
        document.getElementById('kpiTotalVendas').textContent = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalVendas);
        document.getElementById('kpiTotalEntradas').textContent = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalEntradas);
        document.getElementById('kpiTotalSaidas').textContent = totalSaidas;
        document.getElementById('kpiTotalClientes').textContent = totalClientes;
        document.getElementById('kpiTotalProdutos').textContent = totalProdutos;
        document.getElementById('kpiTicketMedio').textContent = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(ticketMedio);
        document.getElementById('kpiTotalDespesas').textContent = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalDespesas);
        
        const resLiqElement = document.getElementById('kpiResultadoLiquido');
        if (resLiqElement) {
            resLiqElement.textContent = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(resultadoLiquido);
            const card = document.getElementById('kpiResultadoLiquidoCard');
            if (card) {
                if (resultadoLiquido >= 0) {
                    card.style.borderTopColor = '#28a745';
                    resLiqElement.style.color = '#28a745';
                } else {
                    card.style.borderTopColor = '#dc3545';
                    resLiqElement.style.color = '#dc3545';
                }
            }
        }
        
        // Gráfico de vendas por mês
        const { data: vendasMes } = await qVendasMes;
        
        if (vendasMes || fiadoPagsValidos.length > 0) {
            const vendasPorMes = {};
            (vendasMes || []).forEach(v => {
                if (ehVendaFiado(v.forma_pagamento)) return;
                const mes = new Date(v.data).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
                vendasPorMes[mes] = (vendasPorMes[mes] || 0) + (Number(v.total) || 0);
            });
            fiadoPagsValidos.forEach(p => {
                const mes = new Date(p.data_pagamento).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
                vendasPorMes[mes] = (vendasPorMes[mes] || 0) + (Number(p.valor_pago) || 0);
            });
            
            const labels = Object.keys(vendasPorMes);
            const valores = Object.values(vendasPorMes);
            
            const ctx = document.getElementById('chartVendasMes');
            if (ctx) {
                if (chartVendasMes) chartVendasMes.destroy();
                chartVendasMes = new Chart(ctx, {
                    type: 'line',
                    data: {
                        labels: labels,
                        datasets: [{
                            label: 'Vendas (R$)',
                            data: valores,
                            backgroundColor: 'rgba(235, 94, 40, 0.1)',
                            borderColor: '#eb5e28',
                            borderWidth: 2,
                            fill: true,
                            tension: 0.4
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: true,
                        plugins: { legend: { display: false } },
                        scales: {
                            y: {
                                beginAtZero: true,
                                ticks: { callback: v => 'R$ ' + v.toFixed(2) }
                            }
                        }
                    }
                });
            }
        }
        
        // Gráfico Top 5 Produtos
        const { data: topProdutos } = await qSaidaItens.limit(100);
        
        if (topProdutos) {
            const produtosMap = {};
            topProdutos.forEach(item => {
                const nome = item.produtos?.nome || 'Produto';
                produtosMap[nome] = (produtosMap[nome] || 0) + (item.quantidade || 0);
            });
            
            const top5 = Object.entries(produtosMap)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5);
            
            const ctxTop = document.getElementById('chartTopProdutos');
            if (ctxTop && top5.length > 0) {
                if (chartTopProdutos) chartTopProdutos.destroy();
                chartTopProdutos = new Chart(ctxTop, {
                    type: 'bar',
                    data: {
                        labels: top5.map(item => item[0]),
                        datasets: [{
                            label: 'Quantidade Vendida',
                            data: top5.map(item => item[1]),
                            backgroundColor: ['#eb5e28', '#403d39', '#ccc5b9', '#252422', '#fffcf2'],
                            borderRadius: 8
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: true,
                        plugins: { legend: { display: false } },
                        scales: {
                            y: { beginAtZero: true, ticks: { stepSize: 1 } }
                        }
                    }
                });
            }
        }
        
    } catch (error) {
        console.error('Erro ao carregar dashboard:', error);
        mostrarNotificacao('Erro ao carregar dashboard', 'error');
    }
}

// =====================================================
// MOVIMENTO DIÁRIO
// =====================================================

function formatarPeriodoMovimentoTexto(dataInicio, dataFim) {
    if (!dataInicio && !dataFim) return '';
    if (!dataFim || dataInicio === dataFim) {
        return `Data: ${formatarDataISO(dataInicio || dataFim)}`;
    }
    return `Período: ${formatarDataISO(dataInicio)} até ${formatarDataISO(dataFim)}`;
}

async function carregarMovimentoDiario() {
    let dataInicio = document.getElementById('movimentoDataInicio')?.value || document.getElementById('movimentoData')?.value || '';
    let dataFim = document.getElementById('movimentoDataFim')?.value || document.getElementById('movimentoData')?.value || '';

    if (dataInicio && !dataFim) dataFim = dataInicio;
    if (!dataInicio && dataFim) dataInicio = dataFim;

    if (!dataInicio || !dataFim) {
        mostrarNotificacao('Selecione o período (data inicial e final)!', 'warning');
        return;
    }

    if (dataInicio > dataFim) {
        mostrarNotificacao('A data inicial não pode ser maior que a data final!', 'warning');
        return;
    }
    
    try {
        const container = document.getElementById('movimentoContainer');
        container.innerHTML = '<div style="text-align: center; padding: 20px;">Carregando...</div>';
        dadosCarregados.movimento = false;

        const usuarioLogado = JSON.parse(sessionStorage.getItem('usuario'));
        const verOutros = temPermissao('saidas', 'ver_vendas_outros');
        const ehMesmoDia = dataInicio === dataFim;
        const rotuloPeriodo = ehMesmoDia ? 'do Dia' : 'do Período';

        let qEntradas = supabaseClient
            .from('entradas')
            .select(`
                *,
                clientes:fornecedor_id(nome)
            `)
            .gte('data', dataInicio)
            .lte('data', dataFim)
            .order('data', { ascending: false })
            .order('id', { ascending: false });

        let qSaidas = supabaseClient.from('saidas').select(`
            *,
            clientes(nome)
        `).gte('data', dataInicio).lte('data', dataFim).eq('cancelado', false).order('data', { ascending: false }).order('id', { ascending: false });

        let qFiadoPags = supabaseClient.from('contas_receber_pagamentos').select(`
            *,
            clientes(nome)
        `).gte('data_pagamento', `${dataInicio}T00:00:00`).lte('data_pagamento', `${dataFim}T23:59:59`).order('data_pagamento', { ascending: false });

        if (!verOutros) {
            qSaidas = qSaidas.eq('usuario_id', usuarioLogado.id);
            qFiadoPags = qFiadoPags.eq('usuario_id', usuarioLogado.id);
        } else {
            const userFiltro = document.getElementById('filtroUsuarioMovimento')?.value;
            if (userFiltro && userFiltro !== 'todos') {
                qSaidas = qSaidas.eq('usuario_id', parseInt(userFiltro));
                qFiadoPags = qFiadoPags.eq('usuario_id', parseInt(userFiltro));
            }
        }
        
        const [entradasRes, saidasRes, pagsRes] = await Promise.all([
            qEntradas,
            qSaidas,
            qFiadoPags
        ]);
        
        // Excluir eventuais devoluções legadas de entradas para não poluir compras de fornecedores
        const entradas = (entradasRes.data || []).filter(e => !e.observacao?.includes('Série: Dev') && !e.observacao?.includes('Devolu'));
        const saidas = (saidasRes.data || []).filter(s => !isRegistroCancelado(s));
        const fiadoPags = (pagsRes.data || []).filter(p => !isRegistroCancelado(p) && p.tipo_operacao !== 'venda_realizada' && p.tipo_operacao !== 'estorno');
        
        // Armazenar para exportação
        dadosExportacao.movimento = {
            entradas,
            saidas,
            fiadoPags,
            dataInicio,
            dataFim,
            data: ehMesmoDia ? dataInicio : `${dataInicio}_a_${dataFim}`
        };
        
        const totalEntradas = entradas.reduce((sum, e) => sum + (Number(e.total) || 0), 0);
        
        // Faturamento: Saídas não fiadas + Baixas/pagamentos de fiado recebidos no período
        const totalSaidasDiretas = saidas
            .filter(s => !ehVendaFiado(s.forma_pagamento))
            .reduce((sum, s) => sum + (Number(s.total) || 0), 0);
        const totalBaixasFiado = fiadoPags.reduce((sum, p) => sum + (Number(p.valor_pago) || 0), 0);
        const totalFaturamentoDia = totalSaidasDiretas + totalBaixasFiado;
        const saldo = totalFaturamentoDia - totalEntradas;
        
        let html = `
            <div style="margin-bottom: 12px; font-size: 13px; color: var(--gray); font-weight: 600;">
                📅 ${escapeHtml(formatarPeriodoMovimentoTexto(dataInicio, dataFim))}
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 15px; margin-bottom: 20px;">
                <div style="flex:1; min-width:150px; background: #d4edda; padding: 15px; border-radius: 8px; text-align: center;">
                    <strong>Total Entradas (Compras)</strong>
                    <div style="font-size: 20px; color: #155724;">R$ ${totalEntradas.toFixed(2)}</div>
                </div>
                <div style="flex:1; min-width:150px; background: #f8d7da; padding: 15px; border-radius: 8px; text-align: center;">
                    <strong>Faturamento ${rotuloPeriodo} (Líquido)</strong>
                    <div style="font-size: 20px; color: #721c24;">R$ ${totalFaturamentoDia.toFixed(2)}</div>
                </div>
                <div style="flex:1; min-width:150px; background: ${saldo >= 0 ? '#cce5ff' : '#f8d7da'}; padding: 15px; border-radius: 8px; text-align: center;">
                    <strong>Saldo ${rotuloPeriodo}</strong>
                    <div style="font-size: 20px; color: ${saldo >= 0 ? '#004085' : '#721c24'};">R$ ${saldo.toFixed(2)}</div>
                </div>
            </div>
            
            <h4>Entradas ${rotuloPeriodo} (Fornecedores)</h4>
            <table class="table-relatorio">
                <thead>
                    <tr><th>N°</th><th>Data</th><th>Fornecedor</th><th>Total</th><th>Observação</th></tr>
                </thead>
                <tbody>
                    ${entradas.length > 0 ? entradas.map(e => `
                        <tr>
                            <td>#${Number(e.id)}</td>
                            <td>${escapeHtml(formatarDataISO(e.data) || '-')}</td>
                            <td>${escapeHtml(e.clientes?.nome || '-')}</td>
                            <td>R$ ${(Number(e.total) || 0).toFixed(2)}</td>
                            <td>${escapeHtml(e.observacao || '-')}</td>
                        </tr>
                    `).join('') : `<tr><td colspan="5">Nenhuma entrada ${ehMesmoDia ? 'no dia' : 'no período'}</td></tr>`}
                    <tr class="total-row">
                        <td colspan="3"><strong>Total</strong></td>
                        <td><strong>R$ ${totalEntradas.toFixed(2)}</strong></td>
                        <td></td>
                    </tr>
                </tbody>
            </table>
            
            <h4 style="margin-top: 20px;">Saídas / Vendas ${rotuloPeriodo}</h4>
            <table class="table-relatorio">
                <thead>
                    <tr><th>N°</th><th>Data</th><th>Cliente</th><th>Total</th><th>Forma Pagamento</th><th class="no-print" style="width: 210px;">Ações</th></tr>
                </thead>
                <tbody>
                    ${saidas.length > 0 ? saidas.map(s => {
                        const isDevolucao = Number(s.total) < 0;
                        const isFiado = ehVendaFiado(s.forma_pagamento);
                        const valorFmt = isDevolucao 
                            ? `<span style="color: #dc2626; font-weight: 700;">- R$ ${Math.abs(Number(s.total)).toFixed(2)}</span> <span style="background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 4px; font-size: 11px; margin-left: 4px; font-weight: 600;">🔄 Devolução</span>`
                            : `R$ ${(Number(s.total) || 0).toFixed(2)}`;
                        const badgeFiado = isFiado ? ` <span style="background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600;">(A Receber - Fiado)</span>` : '';
                        const nomeCliente = s.clientes?.nome || s.cliente_nome || (isDevolucao ? 'Devolução de Venda' : '-');
                        return `
                        <tr>
                            <td>#${Number(s.id)}</td>
                            <td>${escapeHtml(formatarDataISO(s.data) || '-')}</td>
                            <td>${escapeHtml(nomeCliente)}</td>
                            <td>${valorFmt}</td>
                            <td>${escapeHtml(s.forma_pagamento || '-')}${badgeFiado}</td>
                            <td class="no-print">
                                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                    <button type="button" class="btn-acao-relatorio" onclick="verVendaMovimento(${Number(s.id)})" title="Visualizar detalhes da venda">👁️ Ver Venda</button>
                                    <button type="button" class="btn-acao-relatorio btn-acao-comprovante" onclick="abrirComprovanteMovimento(${Number(s.id)})" title="Abrir comprovante para reimpressão">🧾 Comprovante</button>
                                </div>
                            </td>
                        </tr>`;
                    }).join('') : `<tr><td colspan="6">Nenhuma saída ${ehMesmoDia ? 'no dia' : 'no período'}</td></tr>`}
                    <tr class="total-row">
                        <td colspan="3"><strong>Vendas Diretas Faturadas</strong></td>
                        <td><strong>R$ ${totalSaidasDiretas.toFixed(2)}</strong></td>
                        <td></td>
                        <td class="no-print"></td>
                    </tr>
                </tbody>
            </table>

            ${fiadoPags.length > 0 ? `
            <h4 style="margin-top: 20px;">Recebimentos / Baixas de Fiado ${rotuloPeriodo}</h4>
            <table class="table-relatorio">
                <thead>
                    <tr><th>N°</th><th>Data</th><th>Cliente</th><th>Valor Recebido</th><th>Forma Pagamento</th><th>Operação</th></tr>
                </thead>
                <tbody>
                    ${fiadoPags.map(p => `
                        <tr>
                            <td>#${Number(p.id)}</td>
                            <td>${escapeHtml(formatarDataISO(p.data_pagamento) || '-')}</td>
                            <td>${escapeHtml(p.clientes?.nome || p.cliente_nome || '-')}</td>
                            <td style="color: #059669; font-weight: 700;">+ R$ ${(Number(p.valor_pago) || 0).toFixed(2)}</td>
                            <td>${escapeHtml(p.forma_pagamento || 'Dinheiro')}</td>
                            <td><span style="background: #d1fae5; color: #065f46; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600;">${p.tipo_operacao === 'pagamento_inicial' ? 'Entrada' : (p.tipo_operacao === 'pagamento_final' ? 'Quitação' : 'Amortização')}</span></td>
                        </tr>
                    `).join('')}
                    <tr class="total-row">
                        <td colspan="3"><strong>Total Recebido em Fiado</strong></td>
                        <td style="color: #059669;"><strong>R$ ${totalBaixasFiado.toFixed(2)}</strong></td>
                        <td colspan="2"></td>
                    </tr>
                </tbody>
            </table>
            ` : ''}
        `;
        
        container.innerHTML = html;
        dadosCarregados.movimento = true;
        
        if (!temPermissao('relatorios', 'exportar')) {
            document.querySelectorAll('.btn-excel, .btn-pdf').forEach(btn => {
                btn.style.display = 'none';
            });
        }
        
    } catch (error) {
        console.error('Erro ao carregar movimento diário:', error);
        document.getElementById('movimentoContainer').innerHTML = '<div style="text-align: center; padding: 20px; color: red;">Erro ao carregar dados</div>';
        dadosCarregados.movimento = false;
    }
}

let vendaSelecionadaMovimentoId = null;

function configurarModalDetalhesVendaRelatorio() {
    const modal = document.getElementById('modalDetalhesVendaRelatorio');
    if (!modal || modal.dataset.bound) return;
    modal.dataset.bound = '1';

    const fechar = () => { modal.style.display = 'none'; };
    modal.querySelector('.close-detalhes-venda')?.addEventListener('click', fechar);
    document.getElementById('btnFecharDetalhesVendaRelatorio')?.addEventListener('click', fechar);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) fechar();
    });
    document.getElementById('btnAbrirComprovanteDetalhesVenda')?.addEventListener('click', async () => {
        if (!vendaSelecionadaMovimentoId) return;
        const id = vendaSelecionadaMovimentoId;
        fechar();
        await abrirComprovanteMovimento(id);
    });
}

async function verVendaMovimento(vendaId) {
    try {
        if (!window.AionComprovanteVenda) {
            throw new Error('Módulo de comprovante não carregado.');
        }
        configurarModalDetalhesVendaRelatorio();
        vendaSelecionadaMovimentoId = vendaId;

        const modal = document.getElementById('modalDetalhesVendaRelatorio');
        const body = document.getElementById('detalhesVendaRelatorioBody');
        const titulo = document.getElementById('tituloDetalhesVendaRelatorio');
        if (titulo) titulo.textContent = `👁️ Detalhes da Venda #${vendaId}`;
        if (body) body.innerHTML = '<div style="text-align:center; padding:24px;">Carregando dados da venda...</div>';
        if (modal) modal.style.display = 'flex';

        const { venda, itens, cliente, contaReceber } = await window.AionComprovanteVenda.carregarDetalhesVenda(supabaseClient, vendaId);
        const fmtMoeda = window.AionComprovanteVenda.formatarMoedaComprovante;
        const fmtData = window.AionComprovanteVenda.formatarDataComprovante;

        const isDevolucao = Number(venda?.total) < 0;
        const originalSubtotal = (itens || []).reduce((s, i) => s + (Math.abs(i.quantidade) * (i.valor_unitario || 0)), 0);
        const descontoProdutos = (itens || []).reduce((s, i) => s + ((Math.abs(i.quantidade) * (i.valor_unitario || 0)) - Math.abs(i.subtotal || 0)), 0);
        const descontoVenda = Number(venda?.desconto) || 0;
        const totalVenda = Number(venda?.total) || 0;
        const nomeCliente = venda?.cliente_nome || cliente?.nome || 'Consumidor Final (Sem identificação)';
        const cpfCliente = venda?.cliente_cpf || cliente?.cpf_cnpj || '';
        const telCliente = cliente?.telefone || '';

        if (titulo) {
            titulo.textContent = isDevolucao
                ? `🔄 Estorno / Devolução #${venda?.id || vendaId}`
                : `👁️ Detalhes da Venda #${venda?.id || vendaId}`;
        }

        if (body) {
            body.innerHTML = `
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap:10px; margin-bottom:14px;">
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px;">
                        <div style="font-size:11px; color:#64748b; font-weight:700; text-transform:uppercase;">Data / Hora</div>
                        <div style="font-size:14px; font-weight:700; color:#0f172a; margin-top:2px;">${escapeHtml(fmtData(venda?.data))}${venda?.hora ? ' - ' + escapeHtml(venda.hora) : ''}</div>
                    </div>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px;">
                        <div style="font-size:11px; color:#64748b; font-weight:700; text-transform:uppercase;">Operador / Vendedor</div>
                        <div style="font-size:14px; font-weight:700; color:#0f172a; margin-top:2px;">${escapeHtml(venda?.usuarios?.nome || '-')}</div>
                    </div>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px;">
                        <div style="font-size:11px; color:#64748b; font-weight:700; text-transform:uppercase;">Pagamento</div>
                        <div style="font-size:14px; font-weight:700; color:#0f172a; margin-top:2px;">${escapeHtml(venda?.forma_pagamento || '-')}</div>
                    </div>
                </div>

                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px; margin-bottom:14px; font-size:13px;">
                    <div style="font-weight:700; color:#1e293b; margin-bottom:4px;">👤 Cliente</div>
                    <div><strong>Nome:</strong> ${escapeHtml(nomeCliente)}</div>
                    ${cpfCliente ? `<div><strong>CPF/CNPJ:</strong> ${escapeHtml(cpfCliente)}</div>` : ''}
                    ${telCliente ? `<div><strong>Telefone:</strong> ${escapeHtml(telCliente)}</div>` : ''}
                    ${venda?.observacao ? `<div style="margin-top:6px;"><strong>Observação:</strong> ${escapeHtml(venda.observacao)}</div>` : ''}
                </div>

                <h4 style="margin:0 0 8px 0; font-size:14px; color:#0f172a;">📦 Itens da Venda</h4>
                <table class="table-relatorio" style="margin-bottom:14px;">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Produto</th>
                            <th>Qtd.</th>
                            <th>Unitário</th>
                            <th>Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${(itens && itens.length > 0) ? itens.map(item => {
                            const isManualOuMesa = item.produtos?.codigo === 'REST-MESA' || item.codigo === 'REST-MESA' || item.codigo === 'MANUAL';
                            const nomeItem = (isManualOuMesa && (item.serial || item.nome))
                                ? (item.serial || item.nome)
                                : (item.produtos?.nome || item.nome || item.serial || 'Produto');
                            const codigoItem = isManualOuMesa ? (item.produtos?.codigo || 'SERV') : (item.produtos?.codigo || item.produto_id || '-');
                            const numSerieImei = item.numero_serie || (!isManualOuMesa ? item.serial : null) || item.imei;
                            const descItem = (Math.abs(item.quantidade) * (item.valor_unitario || 0)) - Math.abs(item.subtotal || 0);
                            return `
                                <tr>
                                    <td>${escapeHtml(codigoItem)}</td>
                                    <td>
                                        <strong>${escapeHtml(nomeItem)}</strong>
                                        ${numSerieImei ? `<div style="font-size:11px; color:#475569;">IMEI/Série: ${escapeHtml(numSerieImei)}</div>` : ''}
                                        ${descItem > 0 ? `<div style="font-size:11px; color:#dc2626;">Desconto: - ${fmtMoeda(descItem)}</div>` : ''}
                                    </td>
                                    <td>${Math.abs(item.quantidade)}</td>
                                    <td>${fmtMoeda(item.valor_unitario)}</td>
                                    <td><strong>${isDevolucao ? '-' : ''}${fmtMoeda(Math.abs(item.subtotal || 0))}</strong></td>
                                </tr>
                            `;
                        }).join('') : '<tr><td colspan="5">Nenhum item encontrado</td></tr>'}
                    </tbody>
                </table>

                <div style="background:#f1f5f9; border-radius:8px; padding:12px; font-size:13px;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                        <span>Subtotal dos Itens:</span>
                        <strong>${fmtMoeda(originalSubtotal)}</strong>
                    </div>
                    ${descontoProdutos > 0 ? `
                    <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:#dc2626;">
                        <span>(-) Desconto nos Produtos:</span>
                        <strong>- ${fmtMoeda(descontoProdutos)}</strong>
                    </div>` : ''}
                    ${descontoVenda > 0 ? `
                    <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:#dc2626;">
                        <span>(-) Desconto na Venda:</span>
                        <strong>- ${fmtMoeda(descontoVenda)}</strong>
                    </div>` : ''}
                    <div style="display:flex; justify-content:space-between; padding-top:6px; border-top:1px solid #cbd5e1; font-size:16px; font-weight:800; color:${isDevolucao ? '#dc2626' : '#0f172a'};">
                        <span>${isDevolucao ? 'VALOR ESTORNADO:' : 'TOTAL DA VENDA:'}</span>
                        <span>${isDevolucao ? `- ${fmtMoeda(Math.abs(totalVenda))}` : fmtMoeda(totalVenda)}</span>
                    </div>
                    ${contaReceber ? `
                    <div style="margin-top:8px; padding-top:8px; border-top:1px dashed #b45309; font-size:12px; color:#92400e;">
                        <strong>📋 DAV Fiado:</strong> ${escapeHtml(contaReceber.numero_documento || `DAV-${vendaId}`)} |
                        Pago: ${fmtMoeda(contaReceber.valor_pago)} |
                        Saldo Restante: <strong>${fmtMoeda(contaReceber.saldo_devedor)}</strong>
                    </div>` : ''}
                </div>
            `;
        }
    } catch (error) {
        console.error('Erro ao carregar detalhes da venda:', error);
        mostrarNotificacao('Erro ao carregar detalhes da venda: ' + error.message, 'error');
    }
}

async function abrirComprovanteMovimento(vendaId) {
    try {
        if (!window.AionComprovanteVenda) {
            throw new Error('Módulo de comprovante não carregado.');
        }
        await window.AionComprovanteVenda.abrirComprovanteVenda({
            supabaseClient,
            vendaId
        });
    } catch (error) {
        console.error('Erro ao abrir comprovante da venda:', error);
        mostrarNotificacao('Erro ao abrir comprovante: ' + error.message, 'error');
    }
}

// =====================================================
// FATURAMENTO
// =====================================================

async function carregarFaturamento() {
    try {
        const plano = document.getElementById('faturamentoPlano').value;
        const dataInicio = document.getElementById('faturamentoDataInicio')?.value;
        const dataFim = document.getElementById('faturamentoDataFim')?.value;
        const container = document.getElementById('faturamentoContainer');
        container.innerHTML = '<div style="text-align: center; padding: 20px;">Carregando...</div>';
        dadosCarregados.faturamento = false;
        
        const usuarioLogado = JSON.parse(sessionStorage.getItem('usuario'));
        const verOutros = temPermissao('saidas', 'ver_vendas_outros');

        let qVendas = supabaseClient
            .from('saidas')
            .select('data, total, forma_pagamento')
            .eq('cancelado', false)
            .order('data', { ascending: true });

        if (dataInicio) qVendas = qVendas.gte('data', dataInicio);
        if (dataFim) qVendas = qVendas.lte('data', dataFim);

        let qPags = supabaseClient
            .from('contas_receber_pagamentos')
            .select('data_pagamento, valor_pago, cancelado, tipo_operacao')
            .order('data_pagamento', { ascending: true });

        if (dataInicio) qPags = qPags.gte('data_pagamento', `${dataInicio}T00:00:00`);
        if (dataFim) qPags = qPags.lte('data_pagamento', `${dataFim}T23:59:59`);

        if (!verOutros) {
            qVendas = qVendas.eq('usuario_id', usuarioLogado.id);
            qPags = qPags.eq('usuario_id', usuarioLogado.id);
        } else {
            const userFiltro = document.getElementById('filtroUsuarioFaturamento')?.value;
            if (userFiltro && userFiltro !== 'todos') {
                qVendas = qVendas.eq('usuario_id', parseInt(userFiltro));
                qPags = qPags.eq('usuario_id', parseInt(userFiltro));
            }
        }

        const [vendasRes, pagsRes] = await Promise.all([qVendas, qPags]);
        const vendas = (vendasRes.data || []).filter(v => !isRegistroCancelado(v));
        const pagamentosFiado = (pagsRes.data || []).filter(p => !isRegistroCancelado(p) && p.tipo_operacao !== 'venda_realizada' && p.tipo_operacao !== 'estorno');
        
        if (vendas.length === 0 && pagamentosFiado.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 20px;">Nenhum faturamento encontrado</div>';
            dadosCarregados.faturamento = false;
            return;
        }

        const obterChavePeriodo = (dataObj) => {
            switch(plano) {
                case 'diario':
                    return dataObj.toISOString().split('T')[0];
                case 'semanal':
                    const semana = typeof dataObj.getWeek === 'function' ? dataObj.getWeek() : 1;
                    return `Semana ${semana} - ${dataObj.getFullYear()}`;
                case 'mensal':
                    return dataObj.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
                case 'anual':
                    return dataObj.getFullYear().toString();
                default:
                    return dataObj.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
            }
        };
        
        const grupos = {};

        // 1. Somar vendas diretas (excluindo fiado "A Pagar (F)")
        vendas.forEach(v => {
            if (ehVendaFiado(v.forma_pagamento)) return;
            const data = new Date(v.data);
            const chave = obterChavePeriodo(data);
            grupos[chave] = (grupos[chave] || 0) + (Number(v.total) || 0);
        });

        // 2. Somar recebimentos / baixas de fiado realizadas no período
        pagamentosFiado.forEach(p => {
            const valor = Number(p.valor_pago) || 0;
            if (valor <= 0) return;
            const data = new Date(p.data_pagamento);
            const chave = obterChavePeriodo(data);
            grupos[chave] = (grupos[chave] || 0) + valor;
        });
        
        const labels = Object.keys(grupos);
        const valores = Object.values(grupos);
        const total = valores.reduce((sum, v) => sum + v, 0);
        
        // Armazenar para exportação
        dadosExportacao.faturamento = { labels, valores, total, plano, dataInicio, dataFim };
        
        let html = `
            <div style="display: flex; flex-wrap: wrap; gap: 15px; margin-bottom: 20px;">
                <div style="flex:1; min-width:180px; background: #d4edda; padding: 15px; border-radius: 8px; text-align: center;">
                    <strong>Total Faturamento</strong>
                    <div style="font-size: 22px; color: #155724;">R$ ${total.toFixed(2)}</div>
                </div>
                <div style="flex:1; min-width:180px; background: #cce5ff; padding: 15px; border-radius: 8px; text-align: center;">
                    <strong>Periodo</strong>
                    <div style="font-size: 16px; color: #004085;">${labels.length} periodos</div>
                </div>
            </div>
            
            <table class="table-relatorio">
                <thead>
                    <tr><th>Período</th><th style="text-align: right;">Valor (R$)</th><th style="text-align: right;">% do Total</th></tr>
                </thead>
                <tbody>
                    ${labels.map((label, i) => `
                        <tr>
                            <td>${label}</td>
                            <td style="text-align: right;">R$ ${valores[i].toFixed(2)}</td>
                            <td style="text-align: right;">${total > 0 ? ((valores[i] / total) * 100).toFixed(1) : 0}%</td>
                        </tr>
                    `).join('')}
                    <tr class="total-row">
                        <td><strong>TOTAL</strong></td>
                        <td style="text-align: right;"><strong>R$ ${total.toFixed(2)}</strong></td>
                        <td style="text-align: right;"><strong>100%</strong></td>
                    </tr>
                </tbody>
            </table>
        `;
        
        container.innerHTML = html;
        dadosCarregados.faturamento = true;
        
        // Gráfico
        const ctx = document.getElementById('chartFaturamento');
        if (ctx) {
            if (chartFaturamento) chartFaturamento.destroy();
            chartFaturamento = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Faturamento (R$)',
                        data: valores,
                        backgroundColor: 'rgba(235, 94, 40, 0.6)',
                        borderColor: 'rgba(235, 94, 40, 1)',
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: { callback: v => 'R$ ' + v.toFixed(2) }
                        }
                    }
                }
            });
        }
        
        if (!temPermissao('relatorios', 'exportar')) {
            document.querySelectorAll('.btn-excel, .btn-pdf').forEach(btn => {
                btn.style.display = 'none';
            });
        }
        
    } catch (error) {
        console.error('Erro ao carregar faturamento:', error);
        document.getElementById('faturamentoContainer').innerHTML = '<div style="text-align: center; padding: 20px; color: red;">Erro ao carregar dados</div>';
        dadosCarregados.faturamento = false;
    }
}

// =====================================================
// VENDAS POR PRODUTO
// =====================================================

async function carregarVendasProduto() {
    try {
        const dataInicio = document.getElementById('vendasDataInicio').value;
        const dataFim = document.getElementById('vendasDataFim').value;
        const container = document.getElementById('vendasProdutoContainer');
        
        container.innerHTML = '<div style="text-align: center; padding: 20px;">Carregando...</div>';
        dadosCarregados.vendas = false;
        
        const usuarioLogado = JSON.parse(sessionStorage.getItem('usuario'));
        const verOutros = temPermissao('saidas', 'ver_vendas_outros');

        // Buscar IDs de saídas válidas de acordo com filtros de data e usuário
        let qSaidas = supabaseClient.from('saidas').select('id').eq('cancelado', false);
        
        if (dataInicio) qSaidas = qSaidas.gte('data', dataInicio);
        if (dataFim) qSaidas = qSaidas.lte('data', dataFim);
        
        if (!verOutros) {
            qSaidas = qSaidas.eq('usuario_id', usuarioLogado.id);
        } else {
            const userFiltro = document.getElementById('filtroUsuarioVendas')?.value;
            if (userFiltro && userFiltro !== 'todos') {
                qSaidas = qSaidas.eq('usuario_id', parseInt(userFiltro));
            }
        }
        
        const { data: saidasValidas } = await qSaidas;
        const idsValidos = saidasValidas ? saidasValidas.map(s => s.id) : [];

        if (idsValidos.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 20px;">Nenhum produto vendido no período</div>';
            dadosCarregados.vendas = false;
            return;
        }

        let query = supabaseClient
            .from('saida_itens')
            .select(`
                quantidade,
                subtotal,
                produtos (id, nome, codigo, categoria)
            `)
            .in('saida_id', idsValidos);
        
        const { data: itens } = await query;
        
        if (!itens || itens.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 20px;">Nenhum produto vendido no período</div>';
            dadosCarregados.vendas = false;
            return;
        }
        
        const produtosMap = {};
        itens.forEach(item => {
            const nome = item.produtos?.nome || 'Produto';
            const codigo = item.produtos?.codigo || '-';
            if (!produtosMap[nome]) {
                produtosMap[nome] = {
                    codigo: codigo,
                    categoria: item.produtos?.categoria || '-',
                    quantidade: 0,
                    total: 0
                };
            }
            produtosMap[nome].quantidade += item.quantidade || 0;
            produtosMap[nome].total += item.subtotal || 0;
        });
        
        const sorted = Object.entries(produtosMap)
            .filter(([_, d]) => d.quantidade > 0 || d.total > 0)
            .sort((a, b) => b[1].total - a[1].total);
        
        const totalGeral = sorted.reduce((sum, item) => sum + item[1].total, 0);
        
        // Armazenar para exportação
        dadosExportacao.vendas = { sorted, totalGeral, dataInicio, dataFim };
        
        let html = `
            <div style="margin-bottom: 15px; background: #d4edda; padding: 15px; border-radius: 8px; text-align: center;">
                <strong>Total Geral de Vendas</strong>
                <div style="font-size: 22px; color: #155724;">R$ ${totalGeral.toFixed(2)}</div>
            </div>
            
            <table class="table-relatorio">
                <thead>
                    <tr>
                        <th>Código</th>
                        <th>Produto</th>
                        <th>Categoria</th>
                        <th style="text-align: center;">Qtd Vendida</th>
                        <th style="text-align: right;">Total (R$)</th>
                        <th style="text-align: right;">%</th>
                    </tr>
                </thead>
                <tbody>
                    ${sorted.map(([nome, dados]) => `
                        <tr>
                            <td>${dados.codigo}</td>
                            <td><strong>${nome}</strong></td>
                            <td>${dados.categoria}</td>
                            <td style="text-align: center;">${dados.quantidade}</td>
                            <td style="text-align: right;">R$ ${dados.total.toFixed(2)}</td>
                            <td style="text-align: right;">${totalGeral > 0 ? ((dados.total / totalGeral) * 100).toFixed(1) : 0}%</td>
                        </tr>
                    `).join('')}
                    <tr class="total-row">
                        <td colspan="3"><strong>TOTAL</strong></td>
                        <td style="text-align: center;"><strong>${sorted.reduce((sum, item) => sum + item[1].quantidade, 0)}</strong></td>
                        <td style="text-align: right;"><strong>R$ ${totalGeral.toFixed(2)}</strong></td>
                        <td style="text-align: right;"><strong>100%</strong></td>
                    </tr>
                </tbody>
            </table>
        `;
        
        container.innerHTML = html;
        dadosCarregados.vendas = true;
        
        if (!temPermissao('relatorios', 'exportar')) {
            document.querySelectorAll('.btn-excel, .btn-pdf').forEach(btn => {
                btn.style.display = 'none';
            });
        }
        
    } catch (error) {
        console.error('Erro ao carregar vendas por produto:', error);
        document.getElementById('vendasProdutoContainer').innerHTML = '<div style="text-align: center; padding: 20px; color: red;">Erro ao carregar dados</div>';
        dadosCarregados.vendas = false;
    }
}

async function carregarComissoesColaborador() {
    const container = document.getElementById('colaboradorContainer');
    if (!container) return;

    container.innerHTML = '<div style="text-align: center; padding: 20px;">Calculando comissões...</div>';

    const dataInicio = document.getElementById('colabDataInicio')?.value;
    const dataFim = document.getElementById('colabDataFim')?.value;

    try {
        // 1. Obter colaboradores
        const { data: colabs, error: colabError } = await supabaseClient
            .from('colaboradores')
            .select('*');

        if (colabError) throw colabError;

        // 2. Obter vendas com seu respectivo colaborador_id
        let querySales = supabaseClient
            .from('saidas')
            .select('id, total, colaborador_id, cancelado, data, comissao_calculada')
            .eq('cancelado', false);

        if (dataInicio) {
            querySales = querySales.gte('data', dataInicio);
        }
        if (dataFim) {
            querySales = querySales.lte('data', dataFim);
        }

        const { data: salesList, error: salesErrorList } = await querySales;
        if (salesErrorList) throw salesErrorList;

        if (!salesList || salesList.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 20px;">Nenhuma venda encontrada no período selecionado</div>';
            // Zera dados de exportação
            dadosExportacao.colaborador = [];
            return;
        }

        // 3. Obter itens de saída para computar serviços e produtos
        const saleIds = salesList.map(s => s.id);
        const { data: saleItems, error: itemsError } = await supabaseClient
            .from('saida_itens')
            .select('saida_id, produto_id, quantidade, valor_unitario, subtotal, produtos(tipo, nome, comissao_habilitada, comissao_100_porcento, comissao_valor)')
            .in('saida_id', saleIds);

        if (itemsError) throw itemsError;

        // 4. Calcular comissão para cada colaborador
        const reportData = (colabs || []).map(colab => {
            const colabSales = salesList.filter(s => s.colaborador_id === colab.id);
            
            let faturamentoTotal = 0;
            let comissaoGerada = 0;
            let qtdVendas = colabSales.length;

            colabSales.forEach(sale => {
                faturamentoTotal += parseFloat(sale.total || 0);

                const items = (saleItems || []).filter(item => item.saida_id === sale.id);
                if (items.length === 0) {
                    if (sale.comissao_calculada !== undefined && sale.comissao_calculada !== null && parseFloat(sale.comissao_calculada) >= 0) {
                        comissaoGerada += parseFloat(sale.comissao_calculada);
                    }
                } else {
                    items.forEach(item => {
                        const subtotalItem = parseFloat(item.subtotal || item.valor_unitario * item.quantidade || 0);
                        const isServico = item.produtos?.tipo === 'servico';

                        if (isServico) {
                            if (item.produtos?.comissao_habilitada === true) {
                                if (item.produtos?.comissao_100_porcento === true) {
                                    comissaoGerada += subtotalItem;
                                } else {
                                    comissaoGerada += (parseFloat(item.produtos?.comissao_valor || 0) * item.quantidade);
                                }
                            } else {
                                const pctComissao = parseFloat(colab.comissao || 0) / 100;
                                comissaoGerada += subtotalItem * pctComissao;
                            }
                        }
                        // Produtos normais NÃO geram comissão
                    });
                }
            });

            return {
                id: colab.id,
                nome: `${colab.nome} ${colab.sobrenome || ''}`,
                funcao: colab.funcao || 'Colaborador',
                comissaoPct: parseFloat(colab.comissao || 0),
                qtdVendas,
                faturamentoTotal,
                comissaoGerada
            };
        });

        // Salvar dados globais para exportação
        dadosExportacao.colaborador = reportData;

        // Renderizar a tabela
        let html = `
            <div class="table-container" style="margin-top: 15px;">
                <table>
                    <thead>
                        <tr>
                            <th>Colaborador</th>
                            <th>Função</th>
                            <th style="text-align: center;">Vendas Realizadas</th>
                            <th style="text-align: right;">Comissão Base (%)</th>
                            <th style="text-align: right;">Total Faturado (R$)</th>
                            <th style="text-align: right; color: var(--primary); font-weight: bold;">Comissão Devida (R$)</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        let totalFaturadoGeral = 0;
        let totalComissaoGeral = 0;
        let totalVendasRealizadas = 0;

        reportData.forEach(row => {
            totalFaturadoGeral += row.faturamentoTotal;
            totalComissaoGeral += row.comissaoGerada;
            totalVendasRealizadas += row.qtdVendas;

            html += `
                <tr>
                    <td><strong>${row.nome}</strong></td>
                    <td>${row.funcao}</td>
                    <td style="text-align: center;">${row.qtdVendas}</td>
                    <td style="text-align: right;"><span class="commission-badge">${row.comissaoPct.toFixed(2)}%</span></td>
                    <td style="text-align: right;">R$ ${row.faturamentoTotal.toFixed(2)}</td>
                    <td style="text-align: right; font-weight: bold; color: var(--primary);">R$ ${row.comissaoGerada.toFixed(2)}</td>
                </tr>
            `;
        });

        html += `
                        <tr style="background-color: #f9fafb; font-weight: bold; border-top: 2px solid var(--border);">
                            <td colspan="2">TOTAL GERAL</td>
                            <td style="text-align: center;">${totalVendasRealizadas}</td>
                            <td style="text-align: right;">-</td>
                            <td style="text-align: right;">R$ ${totalFaturadoGeral.toFixed(2)}</td>
                            <td style="text-align: right; color: var(--primary); font-size: 15px;">R$ ${totalComissaoGeral.toFixed(2)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;

        container.innerHTML = html;
    } catch (e) {
        console.error('Erro ao gerar relatório de comissões:', e);
        container.innerHTML = `<div style="text-align: center; color: red; padding: 20px;">Erro ao carregar dados: ${e.message || e}</div>`;
    }
}

window.carregarComissoesColaborador = carregarComissoesColaborador;

// =====================================================
// GANHO X CUSTO (LUCRO)
// =====================================================

async function carregarRelatorioLucro() {
    const dataInicio = document.getElementById('lucroDataInicio')?.value;
    const dataFim = document.getElementById('lucroDataFim')?.value;
    const container = document.getElementById('lucroContainer');
    
    if (!dataInicio || !dataFim) {
        mostrarNotificacao('Selecione o período de início e fim!', 'warning');
        return;
    }
    
    container.innerHTML = '<div style="text-align: center; padding: 20px;">Carregando dados...</div>';
    
    try {
        // 1. Obter todas as saídas não canceladas no período
        let querySaidas = supabaseClient
            .from('saidas')
            .select('id, data')
            .eq('cancelado', false)
            .gte('data', dataInicio)
            .lte('data', dataFim);
            
        const { data: saidas, error: errorSaidas } = await querySaidas;
        
        if (errorSaidas) throw errorSaidas;
        
        if (!saidas || saidas.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 20px;">Nenhuma venda encontrada para o período selecionado.</div>';
            
            // Reset KPIs
            document.getElementById('kpiLucroReceita').textContent = 'R$ 0,00';
            document.getElementById('kpiLucroCusto').textContent = 'R$ 0,00';
            document.getElementById('kpiLucroLiquido').textContent = 'R$ 0,00';
            document.getElementById('kpiLucroMargem').textContent = '0,00%';
            
            if (chartLucroObj) {
                chartLucroObj.destroy();
                chartLucroObj = null;
            }
            dadosCarregados.lucro = false;
            return;
        }
        
        const saidaIds = saidas.map(s => s.id);
        const dataMap = {};
        saidas.forEach(s => {
            dataMap[s.id] = s.data;
        });
        
        // 2. Buscar itens vendidos para essas saídas
        const { data: itens, error: errorItens } = await supabaseClient
            .from('saida_itens')
            .select('saida_id, quantidade, valor_unitario, subtotal, produtos(nome, codigo, valor_compra)')
            .in('saida_id', saidaIds);
            
        if (errorItens) throw errorItens;
        
        if (!itens || itens.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 20px;">Nenhum produto vendido encontrado para o período selecionado.</div>';
            
            document.getElementById('kpiLucroReceita').textContent = 'R$ 0,00';
            document.getElementById('kpiLucroCusto').textContent = 'R$ 0,00';
            document.getElementById('kpiLucroLiquido').textContent = 'R$ 0,00';
            document.getElementById('kpiLucroMargem').textContent = '0,00%';
            
            if (chartLucroObj) {
                chartLucroObj.destroy();
                chartLucroObj = null;
            }
            dadosCarregados.lucro = false;
            return;
        }
        
        // 3. Agregar custos e lucros
        let receitaTotal = 0;
        let custoTotal = 0;
        const resumoProdutos = {};
        const resumoDatas = {};
        
        itens.forEach(item => {
            const qtd = item.quantidade || 0;
            const rev = item.subtotal || 0;
            const prod = item.produtos || {};
            const custoUnit = prod.valor_compra || 0;
            const custoItem = qtd * custoUnit;
            const lucroItem = rev - custoItem;
            
            receitaTotal += rev;
            custoTotal += custoItem;
            
            // Agrupar por produto
            const prodKey = prod.nome || 'Produto Desconhecido';
            if (!resumoProdutos[prodKey]) {
                resumoProdutos[prodKey] = {
                    codigo: prod.codigo || '-',
                    quantidade: 0,
                    receita: 0,
                    custo: 0,
                    lucro: 0
                };
            }
            resumoProdutos[prodKey].quantidade += qtd;
            resumoProdutos[prodKey].receita += rev;
            resumoProdutos[prodKey].custo += custoItem;
            resumoProdutos[prodKey].lucro += lucroItem;
            
            // Agrupar por data
            const dataVenda = dataMap[item.saida_id] ? dataMap[item.saida_id].split('T')[0] : 'Sem Data';
            if (!resumoDatas[dataVenda]) {
                resumoDatas[dataVenda] = { receita: 0, custo: 0, lucro: 0 };
            }
            resumoDatas[dataVenda].receita += rev;
            resumoDatas[dataVenda].custo += custoItem;
            resumoDatas[dataVenda].lucro += lucroItem;
        });
        
        const lucroTotal = receitaTotal - custoTotal;
        const margemTotal = receitaTotal > 0 ? (lucroTotal / receitaTotal) * 100 : 0;
        
        // Atualizar KPIs
        const formatarMoedaLocal = (valor) => {
            return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0);
        };
        
        document.getElementById('kpiLucroReceita').textContent = formatarMoedaLocal(receitaTotal);
        document.getElementById('kpiLucroCusto').textContent = formatarMoedaLocal(custoTotal);
        document.getElementById('kpiLucroLiquido').textContent = formatarMoedaLocal(lucroTotal);
        document.getElementById('kpiLucroMargem').textContent = `${margemTotal.toFixed(2)}%`;
        
        // Armazenar para exportação
        dadosExportacao.lucro = {
            receitaTotal,
            custoTotal,
            lucroTotal,
            margemTotal,
            dataInicio,
            dataFim,
            produtos: Object.entries(resumoProdutos).map(([nome, info]) => ({ nome, ...info }))
        };
        dadosCarregados.lucro = true;
        
        // Renderizar tabela detalhada
        let htmlTable = `
            <table class="dashboard-simple-table" id="lucroTable">
                <thead>
                    <tr>
                        <th>Código</th>
                        <th>Produto</th>
                        <th style="text-align: center;">Qtd Vendida</th>
                        <th style="text-align: right;">Preço Venda Médio</th>
                        <th style="text-align: right;">Custo Médio Unit.</th>
                        <th style="text-align: right;">Receita (Ganho)</th>
                        <th style="text-align: right;">Custo Total</th>
                        <th style="text-align: right;">Lucro Líquido</th>
                        <th style="text-align: center;">Margem (%)</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        Object.entries(resumoProdutos).filter(([_, info]) => info.quantidade > 0 || info.receita > 0).forEach(([nome, info]) => {
            const vendaMedia = info.quantidade > 0 ? (info.receita / info.quantidade) : 0;
            const custoUnit = info.quantidade > 0 ? (info.custo / info.quantidade) : 0;
            const margem = info.receita > 0 ? (info.lucro / info.receita) * 100 : 0;
            
            htmlTable += `
                <tr>
                    <td><strong>${info.codigo}</strong></td>
                    <td><strong>${nome}</strong></td>
                    <td style="text-align: center;">${info.quantidade}</td>
                    <td style="text-align: right;">${formatarMoedaLocal(vendaMedia)}</td>
                    <td style="text-align: right;">${formatarMoedaLocal(custoUnit)}</td>
                    <td style="text-align: right;">${formatarMoedaLocal(info.receita)}</td>
                    <td style="text-align: right; color: var(--danger);">${formatarMoedaLocal(info.custo)}</td>
                    <td style="text-align: right; color: ${info.lucro >= 0 ? 'var(--success)' : 'var(--danger)'}; font-weight: bold;">
                        ${formatarMoedaLocal(info.lucro)}
                    </td>
                    <td style="text-align: center; font-weight: 600;">${margem.toFixed(1)}%</td>
                </tr>
            `;
        });
        
        const totalQtdVendida = itens.reduce((sum, item) => sum + (item.quantidade || 0), 0);
        htmlTable += `
                    <tr style="font-weight: bold; background: #faf9f6; border-top: 2px solid var(--border);">
                        <td colspan="2">TOTAL</td>
                        <td style="text-align: center;">${totalQtdVendida}</td>
                        <td style="text-align: right;">-</td>
                        <td style="text-align: right;">-</td>
                        <td style="text-align: right;">${formatarMoedaLocal(receitaTotal)}</td>
                        <td style="text-align: right; color: var(--danger);">${formatarMoedaLocal(custoTotal)}</td>
                        <td style="text-align: right; color: ${lucroTotal >= 0 ? 'var(--success)' : 'var(--danger)'};">${formatarMoedaLocal(lucroTotal)}</td>
                        <td style="text-align: center;">${margemTotal.toFixed(1)}%</td>
                    </tr>
                </tbody>
            </table>
        `;
        
        container.innerHTML = htmlTable;
        
        // Renderizar gráfico
        renderizarGraficoLucro(resumoDatas);
        
    } catch (e) {
        console.error('Erro ao gerar relatório de lucro:', e);
        container.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--danger);">Erro ao carregar dados do relatório.</div>';
        dadosCarregados.lucro = false;
    }
}

function renderizarGraficoLucro(resumoDatas) {
    const canvas = document.getElementById('chartLucro');
    if (!canvas) return;
    
    // Sort dates ascending
    const datasOrdenadas = Object.keys(resumoDatas).sort();
    const receitas = datasOrdenadas.map(d => resumoDatas[d].receita);
    const custos = datasOrdenadas.map(d => resumoDatas[d].custo);
    const lucros = datasOrdenadas.map(d => resumoDatas[d].lucro);
    
    // Formatar datas para exibir dd/mm
    const labelsFormatados = datasOrdenadas.map(d => {
        const parts = d.split('-');
        return parts.length === 3 ? `${parts[2]}/${parts[1]}` : d;
    });
    
    if (chartLucroObj) {
        chartLucroObj.destroy();
    }
    
    const ctx = canvas.getContext('2d');
    chartLucroObj = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labelsFormatados,
            datasets: [
                {
                    label: 'Receita (Ganho)',
                    data: receitas,
                    backgroundColor: '#0A4D68',
                    borderRadius: 4
                },
                {
                    label: 'Custo',
                    data: custos,
                    backgroundColor: '#6b7280',
                    borderRadius: 4
                },
                {
                    label: 'Lucro Líquido',
                    data: lucros,
                    backgroundColor: '#00A86B',
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return 'R$ ' + value;
                        }
                    }
                }
            },
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) {
                                label += ': ';
                            }
                            if (context.parsed.y !== null) {
                                label += new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed.y);
                            }
                            return label;
                        }
                    }
                }
            }
        }
    });
}

window.carregarRelatorioLucro = carregarRelatorioLucro;

// =====================================================
// RELATÓRIO DE PRODUTOS COM DESCONTO & AÇÕES PROMOCIONAIS
// =====================================================

function alternarVisaoDesconto(visao) {
    const btnVendas = document.getElementById('btnVerVendasDesconto');
    const btnProdutos = document.getElementById('btnVerProdutosAcoes');
    const boxVendas = document.getElementById('descontosVendasContainer');
    const boxProdutos = document.getElementById('descontosProdutosCampanhasContainer');

    if (visao === 'produtos') {
        if (boxVendas) boxVendas.style.display = 'none';
        if (boxProdutos) boxProdutos.style.display = 'block';
        if (btnVendas) {
            btnVendas.className = 'btn-secondary';
        }
        if (btnProdutos) {
            btnProdutos.className = 'btn-primary';
        }
        renderizarProdutosEmCampanhas();
    } else {
        if (boxProdutos) boxProdutos.style.display = 'none';
        if (boxVendas) boxVendas.style.display = 'block';
        if (btnProdutos) {
            btnProdutos.className = 'btn-secondary';
        }
        if (btnVendas) {
            btnVendas.className = 'btn-primary';
        }
    }
}

async function renderizarProdutosEmCampanhas() {
    const container = document.getElementById('descontosProdutosCampanhasContainer');
    if (!container) return;
    
    container.innerHTML = '<div style="text-align:center; padding: 25px; color: var(--gray);">Carregando campanhas promocionais...</div>';
    
    try {
        if (!window.PromocoesAPI) {
            container.innerHTML = '<div style="text-align:center; padding: 20px; color: red;">Módulo de promoções indisponível.</div>';
            return;
        }

        const promocoes = await window.PromocoesAPI.listarPromocoes();

        if (!promocoes || promocoes.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 50px 20px; background: white; border-radius: 8px; border: 1px dashed var(--border);">
                    <div style="font-size: 44px; margin-bottom: 12px;">🎯</div>
                    <h3 style="margin-bottom: 8px; color: #1F2937;">Nenhuma Ação Promocional Cadastrada</h3>
                    <p style="color: #6B7280; font-size: 14px; margin-bottom: 20px;">Crie ações promocionais para aplicar descontos automáticos em produtos no PDV.</p>
                    <a href="promocoes.html" class="btn-primary" style="text-decoration: none; display: inline-flex; align-items: center; gap: 8px; padding: 10px 20px; border-radius: 8px; font-weight: 600;">
                        ➕ Criar Nova Ação Promocional
                    </a>
                </div>
            `;
            return;
        }

        let html = `
            <div style="margin-bottom: 15px; display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 13px; color: #4B5563;">Exibindo <strong>${promocoes.length}</strong> campanha(s) promocional(is)</span>
                <a href="promocoes.html" class="btn-primary" style="text-decoration: none; font-size: 12px; padding: 6px 14px; border-radius: 6px;">
                    🎯 Gerenciar Promoções
                </a>
            </div>
        `;

        for (const promo of promocoes) {
            // Calcular status de vigência de forma dinâmica e resiliente
            let statusVigencia = promo.status_vigencia;
            if (!statusVigencia) {
                if (window.PromocoesAPI && typeof window.PromocoesAPI.obterEstadoVigencia === 'function') {
                    statusVigencia = window.PromocoesAPI.obterEstadoVigencia(promo).status;
                } else {
                    const hojeStr = new Date().toISOString().split('T')[0];
                    const dInicio = promo.data_inicio ? String(promo.data_inicio).split('T')[0] : null;
                    const dFim = promo.data_fim ? String(promo.data_fim).split('T')[0] : null;
                    if (promo.ativo === false || promo.ativo === 'false') {
                        statusVigencia = 'inativa';
                    } else if (dInicio && dInicio > hojeStr) {
                        statusVigencia = 'agendada';
                    } else if (dFim && dFim < hojeStr) {
                        statusVigencia = 'expirada';
                    } else {
                        statusVigencia = 'ativa';
                    }
                }
            }

            const statusBadge = statusVigencia === 'ativa'
                ? '<span style="background: #DEF7EC; color: #03543F; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 700;">🟢 Ativa</span>'
                : statusVigencia === 'agendada'
                ? '<span style="background: #FEF08A; color: #854D0E; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 700;">🟡 Agendada</span>'
                : '<span style="background: #FDE8E8; color: #9B1C1C; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 700;">🔴 Inativa / Expirada</span>';

            const tipoDescFormatado = promo.tipo_desconto === 'porcentagem'
                ? `${parseFloat(promo.valor_desconto || 0)}% OFF`
                : promo.tipo_desconto === 'valor_fixo'
                ? `R$ ${parseFloat(promo.valor_desconto || 0).toFixed(2)} OFF`
                : `Preço Fixo: R$ ${parseFloat(promo.valor_desconto || 0).toFixed(2)}`;

            const produtosPromo = await window.PromocoesAPI.listarProdutosPromocao(promo.id);

            html += `
                <div style="background: white; border-radius: 10px; border: 1px solid var(--border); box-shadow: 0 1px 3px rgba(0,0,0,0.05); margin-bottom: 20px; overflow: hidden;">
                    <div style="background: #f9fafb; padding: 16px 20px; border-bottom: 1px solid var(--border); display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px;">
                        <div>
                            <div style="display: flex; align-items: center; gap: 10px;">
                                <h3 style="margin: 0; font-size: 17px; color: #111827;">🏷️ ${promo.nome}</h3>
                                ${statusBadge}
                                <span style="background: #EEF2FF; color: #3730A3; font-weight: 700; font-size: 11px; padding: 3px 8px; border-radius: 4px;">
                                    ${tipoDescFormatado}
                                </span>
                            </div>
                            <div style="font-size: 12px; color: #6B7280; margin-top: 4px;">
                                📅 Vigência: ${formatarDataISO(promo.data_inicio) || '—'} até ${formatarDataISO(promo.data_fim) || 'Indeterminada'}
                                ${promo.descricao ? ` &bull; ${promo.descricao}` : ''}
                            </div>
                        </div>
                        <a href="promocoes.html" style="font-size: 12px; color: #eb5e28; text-decoration: none; font-weight: 600;">
                            Editar Ação &rarr;
                        </a>
                    </div>

                    <div style="padding: 15px 20px;">
                        ${produtosPromo.length === 0 ? `
                            <div style="text-align: center; padding: 20px; color: #9CA3AF; font-size: 13px;">
                                Nenhum produto vinculado a esta promoção. <a href="promocoes.html" style="color: #eb5e28;">Vincular produtos agora</a>
                            </div>
                        ` : `
                            <table class="table-relatorio" style="margin: 0;">
                                <thead>
                                    <tr>
                                        <th>Código</th>
                                        <th>Produto</th>
                                        <th>Categoria</th>
                                        <th style="text-align: right;">Preço Normal</th>
                                        <th style="text-align: right;">Preço Promocional</th>
                                        <th style="text-align: right;">Desconto Unit.</th>
                                        <th style="text-align: center;">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${produtosPromo.map(pp => {
                                        const prod = pp.produtos || pp;
                                        const vVenda = parseFloat(prod.valor_venda || 0);
                                        const tipoDesc = pp.tipo_desconto || promo.tipo_desconto || 'porcentagem';
                                        const valDesc = (pp.valor_desconto !== undefined && pp.valor_desconto !== null) ? pp.valor_desconto : promo.valor_desconto;
                                        let vPromo = vVenda;
                                        let desc = 0;
                                        if (window.PromocoesAPI && typeof window.PromocoesAPI.calcularDescontoItem === 'function') {
                                            const calc = window.PromocoesAPI.calcularDescontoItem(vVenda, tipoDesc, valDesc);
                                            vPromo = calc.precoFinalUnitario;
                                            desc = calc.descontoUnitario;
                                        } else {
                                            desc = tipoDesc === 'porcentagem' ? (vVenda * (parseFloat(valDesc) || 0)) / 100 : (parseFloat(valDesc) || 0);
                                            vPromo = Math.max(0.01, vVenda - desc);
                                        }
                                        const pct = vVenda > 0 ? ((desc / vVenda) * 100).toFixed(0) : 0;
                                        return `
                                            <tr>
                                                <td><span style="font-family: monospace; font-size: 12px;">${prod.codigo || '-'}</span></td>
                                                <td><strong>${prod.nome}</strong></td>
                                                <td>${prod.categoria || '-'}</td>
                                                <td style="text-align: right; text-decoration: line-through; color: #9CA3AF;">R$ ${vVenda.toFixed(2)}</td>
                                                <td style="text-align: right; font-weight: 800; color: #059669; font-size: 14px;">R$ ${vPromo.toFixed(2)}</td>
                                                <td style="text-align: right; color: #DC2626; font-weight: 600;">
                                                    - R$ ${desc.toFixed(2)} <span style="font-size: 11px; background: #FEE2E2; color: #991B1B; padding: 2px 5px; border-radius: 4px;">-${pct}%</span>
                                                </td>
                                                <td style="text-align: center;">
                                                    ${pp.ativo !== false ? '<span style="color: #16A34A; font-size: 12px;">✅ Ativo</span>' : '<span style="color: #DC2626; font-size: 12px;">⏸️ Pausado</span>'}
                                                </td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        `}
                    </div>
                </div>
            `;
        }

        container.innerHTML = html;
    } catch (err) {
        console.error('Erro ao renderizar produtos em campanhas:', err);
        container.innerHTML = `<div style="text-align: center; padding: 20px; color: red;">Erro ao carregar campanhas: ${err.message}</div>`;
    }
}

async function carregarRelatorioDescontos() {
    const container = document.getElementById('descontosVendasContainer');
    if (!container) return;

    container.innerHTML = '<div style="text-align: center; padding: 25px; color: var(--gray);">Carregando relatório de descontos...</div>';
    dadosCarregados.descontos = false;

    const usuarioLogado = JSON.parse(sessionStorage.getItem('usuario')) || {};
    const lojaId = usuarioLogado.loja_id || 1;
    const dataInicio = document.getElementById('descontosDataInicio')?.value;
    const dataFim = document.getElementById('descontosDataFim')?.value;
    const filtroOrigem = document.getElementById('filtroOrigemDesconto')?.value || 'todas';

    // Atualizar opções do dropdown com as campanhas promocionais cadastradas
    if (window.PromocoesAPI) {
        try {
            const promocoes = await window.PromocoesAPI.listarPromocoes();
            const selOrigem = document.getElementById('filtroOrigemDesconto');
            if (selOrigem && promocoes) {
                const optAtual = selOrigem.value;
                selOrigem.innerHTML = `
                    <option value="todas">Todas as Origens</option>
                    <option value="promocao">Todas as Ações Promocionais</option>
                    <option value="manual">Descontos Manuais</option>
                `;
                promocoes.forEach(p => {
                    const opt = document.createElement('option');
                    opt.value = p.nome;
                    opt.textContent = `🏷️ Promoção: ${p.nome}`;
                    selOrigem.appendChild(opt);
                });
                if (optAtual) selOrigem.value = optAtual;
            }
        } catch(e) {
            console.warn('Erro ao atualizar dropdown de origens promocionais:', e);
        }
    }

    try {
        // 1. Buscar saídas no período
        let qSaidas = supabaseClient
            .from('saidas')
            .select('id, data, data_finalizacao, total, desconto, forma_pagamento, observacao, clientes(nome), usuarios!usuario_id(nome)')
            .eq('cancelado', false)
            .order('data', { ascending: false });

        if (dataInicio) qSaidas = qSaidas.gte('data', dataInicio);
        if (dataFim) qSaidas = qSaidas.lte('data', dataFim);

        const { data: saidas, error: errSaidas } = await qSaidas;
        if (errSaidas) throw errSaidas;

        const saidasIds = saidas ? saidas.map(s => s.id) : [];
        const saidasMap = {};
        (saidas || []).forEach(s => { saidasMap[s.id] = s; });

        // 2. Buscar itens de saída (tentando com colunas de desconto)
        let itensBD = [];
        if (saidasIds.length > 0) {
            let resItens = await supabaseClient
                .from('saida_itens')
                .select('id, saida_id, produto_id, quantidade, valor_unitario, subtotal, desconto, origem_desconto, promocao_id, produtos(id, nome, codigo, categoria)')
                .in('saida_id', saidasIds);

            if (resItens.error) {
                console.warn('Fallback para consulta básica de saida_itens:', resItens.error.message);
                const resBasico = await supabaseClient
                    .from('saida_itens')
                    .select('id, saida_id, produto_id, quantidade, valor_unitario, subtotal, produtos(id, nome, codigo, categoria)')
                    .in('saida_id', saidasIds);
                itensBD = resBasico.data || [];
            } else {
                itensBD = resItens.data || [];
            }
        }

        // 3. Obter cache local de vendas detalhadas para complementar / fallback
        const localCacheKey = `erp_vendas_descontos_loja_${lojaId}`;
        const localCache = JSON.parse(localStorage.getItem(localCacheKey) || '[]');
        const localCacheMap = {};
        localCache.forEach(v => {
            localCacheMap[v.venda_id] = v;
        });

        // 4. Consolidar linhas de itens com desconto
        const itensComDesconto = [];
        const vendasComDescontoSet = new Set();
        let totalDescontosConcedidos = 0;
        let totalFaturadoDosItens = 0;

        // Processar itens do BD enriquecendo com cache local se necessário
        itensBD.forEach(it => {
            const venda = saidasMap[it.saida_id];
            const cachedVenda = localCacheMap[it.saida_id];
            const cachedItem = cachedVenda?.itens?.find(ci => ci.produto_id === it.produto_id);

            const qtd = parseFloat(it.quantidade || 1);
            const vUnitOriginal = parseFloat(it.valor_unitario || cachedItem?.valor_unitario || 0);
            const subtotalGravado = parseFloat(it.subtotal || ((vUnitOriginal * qtd) - (cachedItem?.desconto || 0) * qtd));

            let descontoUnit = parseFloat(it.desconto || cachedItem?.desconto || 0);
            let origemDesc = it.origem_desconto || cachedItem?.origem_desconto || null;

            // Se o desconto não estava explícito na coluna da tabela, deduz da diferença entre valor esperado e subtotal cobrado
            if (descontoUnit <= 0 && vUnitOriginal > 0 && qtd > 0) {
                const diferenca = (vUnitOriginal * qtd) - subtotalGravado;
                if (diferenca > 0.009) {
                    descontoUnit = diferenca / qtd;
                }
            }

            // Se o item tem desconto registrado ou calculado
            if (descontoUnit > 0.009) {
                const descTotal = descontoUnit * qtd;
                const subtotalFinal = subtotalGravado;

                // Filtrar por origem se solicitado
                let atendeFiltro = false;
                if (filtroOrigem === 'todas') {
                    atendeFiltro = true;
                } else if (filtroOrigem === 'promocao') {
                    atendeFiltro = Boolean(origemDesc && origemDesc !== 'Manual');
                } else if (filtroOrigem === 'manual') {
                    atendeFiltro = Boolean(!origemDesc || origemDesc === 'Manual');
                } else {
                    atendeFiltro = Boolean(origemDesc && origemDesc.toLowerCase() === filtroOrigem.toLowerCase());
                }

                if (atendeFiltro) {
                    let nomeCli = venda?.clientes?.nome || cachedVenda?.cliente_nome;
                    if (!nomeCli && venda?.observacao && venda.observacao.includes('Cliente:')) {
                        const m = venda.observacao.match(/Cliente:\s*([^|(\n]+)/);
                        if (m) nomeCli = m[1].trim();
                    }

                    itensComDesconto.push({
                        venda_id: it.saida_id,
                        data: venda?.data || cachedVenda?.data || '-',
                        hora: venda?.data_finalizacao ? new Date(venda.data_finalizacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '',
                        produto_id: it.produto_id,
                        codigo: it.produtos?.codigo || cachedItem?.produto_codigo || '-',
                        nome: it.produtos?.nome || cachedItem?.produto_nome || 'Produto',
                        quantidade: qtd,
                        valor_unitario: vUnitOriginal,
                        desconto_unitario: descontoUnit,
                        desconto_total: descTotal,
                        origem_desconto: origemDesc || 'Manual / Promoção',
                        subtotal: subtotalFinal,
                        cliente: nomeCli || 'Consumidor',
                        vendedor: venda?.usuarios?.nome || cachedVenda?.usuario_nome || '-'
                    });

                    vendasComDescontoSet.add(it.saida_id);
                    totalDescontosConcedidos += descTotal;
                    totalFaturadoDosItens += subtotalFinal;
                }
            }
        });

        // Também verificar se há vendas com desconto geral no carrinho que não foi rateado nos itens
        (saidas || []).forEach(v => {
            const descGeral = parseFloat(v.desconto || 0);
            if (descGeral > 0) {
                // Verificar se já somamos descontos de itens dessa venda
                const somaItens = itensComDesconto.filter(i => i.venda_id === v.id).reduce((s, i) => s + i.desconto_total, 0);
                const saldoDesc = descGeral - somaItens;
                if (saldoDesc > 0.009) {
                    let atendeFiltro = (filtroOrigem === 'todas' || filtroOrigem === 'manual');
                    if (atendeFiltro) {
                        let nomeCli = v.clientes?.nome;
                        if (!nomeCli && v.observacao && v.observacao.includes('Cliente:')) {
                            const m = v.observacao.match(/Cliente:\s*([^|(\n]+)/);
                            if (m) nomeCli = m[1].trim();
                        }

                        itensComDesconto.push({
                            venda_id: v.id,
                            data: v.data || '-',
                            hora: v.data_finalizacao ? new Date(v.data_finalizacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '',
                            produto_id: null,
                            codigo: 'GERAL',
                            nome: '🏷️ Desconto Geral no Fechamento da Venda',
                            quantidade: 1,
                            valor_unitario: saldoDesc,
                            desconto_unitario: saldoDesc,
                            desconto_total: saldoDesc,
                            origem_desconto: 'Desconto Geral',
                            subtotal: 0,
                            cliente: nomeCli || 'Consumidor',
                            vendedor: v.usuarios?.nome || '-'
                        });
                        vendasComDescontoSet.add(v.id);
                        totalDescontosConcedidos += saldoDesc;
                    }
                }
            }
        });

        // 5. Atualizar KPIs no DOM
        const kpiTotalDesc = document.getElementById('kpiTotalDescontosConcedidos');
        const kpiItensDesc = document.getElementById('kpiItensComDesconto');
        const kpiVendasDesc = document.getElementById('kpiVendasComDesconto');
        const kpiMediaDesc = document.getElementById('kpiDescontoMedioPercent');

        if (kpiTotalDesc) kpiTotalDesc.textContent = `R$ ${totalDescontosConcedidos.toFixed(2)}`;
        if (kpiItensDesc) kpiItensDesc.textContent = itensComDesconto.length;
        if (kpiVendasDesc) kpiVendasDesc.textContent = vendasComDescontoSet.size;

        const totalSemDesconto = totalFaturadoDosItens + totalDescontosConcedidos;
        const pctMedia = totalSemDesconto > 0 ? ((totalDescontosConcedidos / totalSemDesconto) * 100).toFixed(1) : '0.0';
        if (kpiMediaDesc) kpiMediaDesc.textContent = `${pctMedia}%`;

        // 6. Armazenar dados prontos para exportação
        dadosExportacao.descontos = {
            itens: itensComDesconto,
            totalDescontos: totalDescontosConcedidos,
            totalItens: itensComDesconto.length,
            totalVendas: vendasComDescontoSet.size,
            totalQtd: itensComDesconto.reduce((s, i) => s + i.quantidade, 0),
            totalSubtotal: totalFaturadoDosItens,
            dataInicio: dataInicio,
            dataFim: dataFim,
            origemFiltro: filtroOrigem
        };
        dadosCarregados.descontos = true;

        // 7. Renderizar tabela detalhada
        if (itensComDesconto.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 40px 20px; background: white; border-radius: 8px; border: 1px solid var(--border);">
                    <div style="font-size: 38px; margin-bottom: 10px;">🏷️</div>
                    <h3 style="color: #374151; margin-bottom: 6px;">Nenhum produto vendido com desconto</h3>
                    <p style="color: #6B7280; font-size: 13px;">No período e filtros selecionados, nenhuma venda registrou desconto concedido.</p>
                </div>
            `;
            return;
        }

        let html = `
            <div style="margin-bottom: 15px; display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 13px; color: #4B5563;">Exibindo <strong>${itensComDesconto.length}</strong> registro(s) de itens com desconto</span>
            </div>
            <table class="table-relatorio">
                <thead>
                    <tr>
                        <th>Data / Hora</th>
                        <th>Venda</th>
                        <th>Código</th>
                        <th>Produto</th>
                        <th style="text-align: center;">Qtd</th>
                        <th style="text-align: right;">Preço Normal</th>
                        <th style="text-align: right;">Desconto Total</th>
                        <th style="text-align: center;">Origem do Desconto</th>
                        <th style="text-align: right;">Subtotal Pago</th>
                        <th>Cliente</th>
                        <th>Vendedor</th>
                    </tr>
                </thead>
                <tbody>
                    ${itensComDesconto.map(item => {
                        const isPromo = item.origem_desconto && item.origem_desconto !== 'Manual' && item.origem_desconto !== 'Desconto Geral';
                        const badgeOrigem = isPromo
                            ? `<span style="display:inline-flex; align-items:center; gap:4px; background:#FEF3C7; color:#92400E; padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700; border: 1px solid #FDE68A;">🏷️ ${item.origem_desconto}</span>`
                            : item.origem_desconto === 'Desconto Geral'
                            ? `<span style="background:#EDE9FE; color:#5B21B6; padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700;">💳 Venda Geral</span>`
                            : `<span style="background:#F3F4F6; color:#4B5563; padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700;">👤 Manual</span>`;

                        return `
                            <tr>
                                <td>${formatarDataISO(item.data)} <small style="color:#6B7280;">${item.hora}</small></td>
                                <td><strong>#${item.venda_id}</strong></td>
                                <td><span style="font-family: monospace; font-size: 12px;">${item.codigo}</span></td>
                                <td><strong>${item.nome}</strong></td>
                                <td style="text-align: center;">${item.quantidade}</td>
                                <td style="text-align: right; color: #6B7280;">R$ ${item.valor_unitario.toFixed(2)}</td>
                                <td style="text-align: right; color: #DC2626; font-weight: 700;">
                                    - R$ ${item.desconto_total.toFixed(2)}
                                </td>
                                <td style="text-align: center;">${badgeOrigem}</td>
                                <td style="text-align: right; font-weight: 700; color: #059669;">R$ ${item.subtotal.toFixed(2)}</td>
                                <td>${item.cliente}</td>
                                <td>${item.vendedor}</td>
                            </tr>
                        `;
                    }).join('')}
                    <tr class="total-row" style="background: #F9FAFB; font-weight: bold;">
                        <td colspan="4"><strong>TOTAL CONCEDIDO</strong></td>
                        <td style="text-align: center;"><strong>${itensComDesconto.reduce((s, i) => s + i.quantidade, 0)}</strong></td>
                        <td></td>
                        <td style="text-align: right; color: #DC2626; font-size: 15px;"><strong>- R$ ${totalDescontosConcedidos.toFixed(2)}</strong></td>
                        <td></td>
                        <td style="text-align: right; color: #059669; font-size: 15px;"><strong>R$ ${totalFaturadoDosItens.toFixed(2)}</strong></td>
                        <td colspan="2"></td>
                    </tr>
                </tbody>
            </table>
        `;

        container.innerHTML = html;

        if (!temPermissao('relatorios', 'exportar')) {
            document.querySelectorAll('.btn-excel, .btn-pdf').forEach(btn => {
                btn.style.display = 'none';
            });
        }

    } catch (error) {
        console.error('Erro ao carregar relatório de descontos:', error);
        container.innerHTML = `<div style="text-align: center; padding: 20px; color: red;">Erro ao carregar relatório: ${error.message}</div>`;
        dadosCarregados.descontos = false;
    }
}

// =====================================================
// RELATÓRIO DE DESPESAS & COMPARATIVO FINANCEIRO
// =====================================================

function classificarDespesa(categoria = '', descricao = '') {
    const c = (categoria || '').toLowerCase();
    const d = (descricao || '').toLowerCase();

    if (c.includes('salário') || c.includes('salario') || c.includes('comissão') || c.includes('comissao') ||
        d.includes('comissao') || d.includes('comissão') || d.includes('salario') || d.includes('salário') ||
        d.includes('vendedor') || d.includes('colaborador') || d.includes('funcionario') || d.includes('funcionário')) {
        return { tipo: 'funcionario', label: '👥 Funcionários', badgeClass: 'badge-origem-funcionario' };
    }
    
    if (c.includes('boleto') || d.includes('boleto') || d.includes('fornecedor') || d.includes('pagamento do boleto')) {
        return { tipo: 'boleto', label: '📄 Boleto Fornecedor', badgeClass: 'badge-origem-boleto' };
    }
    
    return { tipo: 'avulsa', label: '🏢 Despesa Avulsa', badgeClass: 'badge-origem-avulsa' };
}

async function carregarRelatorioDespesas() {
    const dataInicio = document.getElementById('despesasDataInicio')?.value;
    const dataFim = document.getElementById('despesasDataFim')?.value;
    const filtroTipo = document.getElementById('filtroTipoDespesa')?.value || 'todos';
    const filtroCategoria = document.getElementById('filtroCategoriaDespesa')?.value || 'todas';
    const filtroStatus = document.getElementById('filtroStatusDespesa')?.value || 'todos';

    const container = document.getElementById('despesasContainer');
    if (container) {
        container.innerHTML = '<div style="text-align: center; padding: 30px; color: var(--gray);">Carregando despesas e balanço financeiro...</div>';
    }

    try {
        // 1. Consultar despesas no período
        let qDesp = supabaseClient.from('despesas').select('*');
        if (dataInicio) qDesp = qDesp.gte('data', dataInicio);
        if (dataFim) qDesp = qDesp.lte('data', dataFim);
        
        // 2. Consultar boletos pendentes da tabela boletos_pagar
        let qBoletos = supabaseClient
            .from('boletos_pagar')
            .select('*, clientes:fornecedor_id(nome), entradas(id, data, total, observacao)')
            .eq('confirmado', false);

        // 3. Consultar saídas (faturamento e comissões) no período para o comparativo
        let qSaidas = supabaseClient
            .from('saidas')
            .select('id, data, total, cancelado, colaborador_id, comissao_calculada, comissao_paga, forma_pagamento')
            .eq('cancelado', false);
        if (dataInicio) qSaidas = qSaidas.gte('data', dataInicio);
        if (dataFim) qSaidas = qSaidas.lte('data', dataFim);

        // 3.1 Consultar baixas/pagamentos de fiado recebidos no período
        let qPags = supabaseClient
            .from('contas_receber_pagamentos')
            .select('valor_pago, cancelado, tipo_operacao');
        if (dataInicio) qPags = qPags.gte('data_pagamento', `${dataInicio}T00:00:00`);
        if (dataFim) qPags = qPags.lte('data_pagamento', `${dataFim}T23:59:59`);

        // 4. Consultar colaboradores para vincular nomes e taxas de comissão
        let qColabs = supabaseClient
            .from('colaboradores')
            .select('id, nome, sobrenome, comissao');

        const [despRes, boletosRes, saidasRes, colabsRes, pagsRes] = await Promise.all([
            qDesp.order('data', { ascending: false }),
            qBoletos.order('data_vencimento', { ascending: false }),
            qSaidas,
            qColabs,
            qPags
        ]);

        const despesasRaw = despRes.data || [];
        const boletosPendentesRaw = boletosRes.data || [];
        const saidasRaw = (saidasRes.data || []).filter(s => !isRegistroCancelado(s));
        const colabsRaw = colabsRes.data || [];
        const fiadoPagsRaw = (pagsRes.data || []).filter(p => !isRegistroCancelado(p) && p.tipo_operacao !== 'venda_realizada' && p.tipo_operacao !== 'estorno');

        const colabMap = {};
        colabsRaw.forEach(c => {
            colabMap[c.id] = c;
        });

        // Faturamento Total no período (Vendas não fiadas + Baixas/pagamentos de fiado recebidos)
        const totalVendasDiretas = saidasRaw
            .filter(s => !ehVendaFiado(s.forma_pagamento))
            .reduce((sum, s) => sum + (Number(s.total) || 0), 0);
        const totalBaixasFiado = fiadoPagsRaw.reduce((sum, p) => sum + (Number(p.valor_pago) || 0), 0);
        const totalFaturamento = totalVendasDiretas + totalBaixasFiado;

        // Normalizar e unificar despesas
        const todasDespesas = [];

        // Adicionar despesas da tabela despesas
        despesasRaw.forEach(d => {
            const cat = d.categoria || 'Outros';
            const desc = d.descricao || '';
            const tipoInfo = classificarDespesa(cat, desc);
            todasDespesas.push({
                id: d.id,
                origemId: d.id,
                tipo: tipoInfo.tipo,
                tipoLabel: tipoInfo.label,
                tipoBadge: tipoInfo.badgeClass,
                descricao: desc,
                categoria: cat,
                valor: Number(d.valor) || 0,
                data: d.data,
                status: d.status || 'pago'
            });
        });

        // Adicionar boletos pendentes da tabela boletos_pagar que ainda não viraram despesa
        boletosPendentesRaw.forEach(b => {
            const dataEntrada = b.entradas?.data ? b.entradas.data.split('T')[0] : (b.created_at ? (typeof b.created_at === 'string' ? b.created_at.split('T')[0] : new Date(b.created_at).toISOString().split('T')[0]) : null);
            const dataVenc = b.data_vencimento ? (typeof b.data_vencimento === 'string' ? b.data_vencimento.split('T')[0] : new Date(b.data_vencimento).toISOString().split('T')[0]) : null;

            // O boleto é relevante ao período se a compra/entrada foi no período OU se vence no período OU se venceu até dataFim e continua pendente
            let pertenceAoPeriodo = true;
            if (dataInicio && dataFim) {
                pertenceAoPeriodo = (dataEntrada && dataEntrada >= dataInicio && dataEntrada <= dataFim) ||
                                    (dataVenc && dataVenc >= dataInicio && dataVenc <= dataFim) ||
                                    (dataVenc && dataVenc <= dataFim);
            } else if (dataInicio) {
                pertenceAoPeriodo = (dataEntrada && dataEntrada >= dataInicio) || (dataVenc && dataVenc >= dataInicio);
            } else if (dataFim) {
                pertenceAoPeriodo = (dataEntrada && dataEntrada <= dataFim) || (dataVenc && dataVenc <= dataFim);
            }

            if (!pertenceAoPeriodo) return;

            let numNota = '-';
            if (b.entradas?.observacao) {
                const match = b.entradas.observacao.match(/Nota:\s*([^\s|]+)/);
                if (match) numNota = match[1];
            }
            const vencFmt = dataVenc ? dataVenc.split('-').reverse().join('/') : '-';
            const dataRef = dataEntrada || dataVenc || new Date().toISOString().split('T')[0];

            todasDespesas.push({
                id: `boleto-${b.id}`,
                origemId: b.id,
                tipo: 'boleto',
                tipoLabel: '📄 Boleto Fornecedor',
                tipoBadge: 'badge-origem-boleto',
                descricao: `Boleto a Pagar - Fornecedor: ${b.clientes?.nome || 'Fornecedor'}${numNota !== '-' ? ' | Nota: #' + numNota : ''} (Venc: ${vencFmt})`,
                categoria: 'Boleto Fornecedor',
                valor: Number(b.valor) || 0,
                data: dataRef,
                status: 'pendente'
            });
        });

        // Adicionar comissões geradas de vendas com colaboradores que estão pendentes
        const vendasComComissaoPend = saidasRaw.filter(s => s.colaborador_id && s.comissao_paga !== true && !s.cancelado);
        vendasComComissaoPend.forEach(s => {
            const colab = colabMap[s.colaborador_id];
            let valorComissao = 0;
            if (s.comissao_calculada !== undefined && s.comissao_calculada !== null && parseFloat(s.comissao_calculada) >= 0) {
                valorComissao = parseFloat(s.comissao_calculada);
            } else if (colab && colab.comissao) {
                const pct = parseFloat(colab.comissao || 0) / 100;
                valorComissao = (Number(s.total) || 0) * pct;
            }

            if (valorComissao <= 0) return;

            const colabNome = colab ? `${colab.nome} ${colab.sobrenome || ''}`.trim() : 'Colaborador';
            const dataVenda = s.data ? (typeof s.data === 'string' ? s.data.split('T')[0] : new Date(s.data).toISOString().split('T')[0]) : (new Date().toISOString().split('T')[0]);

            todasDespesas.push({
                id: `comissao-${s.id}`,
                origemId: s.id,
                tipo: 'funcionario',
                tipoLabel: '👥 Funcionários',
                tipoBadge: 'badge-origem-funcionario',
                descricao: `Comissão a Pagar - ${colabNome} (Venda #${s.id})`,
                categoria: 'Comissão Vendedor',
                valor: valorComissao,
                data: dataVenda,
                status: 'pendente'
            });
        });

        // Ordenar por data decrescente
        todasDespesas.sort((a, b) => new Date(b.data) - new Date(a.data));

        // Filtrar de acordo com os filtros selecionados
        const despesasFiltradas = todasDespesas.filter(d => {
            const matchTipo = filtroTipo === 'todos' || d.tipo === filtroTipo;
            const matchCat = filtroCategoria === 'todas' || d.categoria === filtroCategoria;
            const matchStatus = filtroStatus === 'todos' || d.status === filtroStatus;
            return matchTipo && matchCat && matchStatus;
        });

        // Totais e cálculos financeiros
        let totalDespesasPagas = 0;
        let totalDespesasPendentes = 0;
        let totalDespesasGeral = 0;

        let totalFuncionarios = 0;
        let totalBoletos = 0;
        let totalAvulsas = 0;

        let totalBoletosPendentes = 0;
        let totalComissoesPendentes = 0;

        const categoriasValores = {};

        despesasFiltradas.forEach(d => {
            totalDespesasGeral += d.valor;
            if (d.status === 'pago') {
                totalDespesasPagas += d.valor;
            } else {
                totalDespesasPendentes += d.valor;
                if (d.tipo === 'boleto') totalBoletosPendentes += d.valor;
                if (d.tipo === 'funcionario') totalComissoesPendentes += d.valor;
            }

            if (d.tipo === 'funcionario') totalFuncionarios += d.valor;
            else if (d.tipo === 'boleto') totalBoletos += d.valor;
            else totalAvulsas += d.valor;

            categoriasValores[d.categoria] = (categoriasValores[d.categoria] || 0) + d.valor;
        });

        // Cálculos comparativos
        const saldoRealizado = totalFaturamento - totalDespesasPagas;
        const saldoProjetado = totalFaturamento - totalDespesasGeral;
        const margemRealizada = totalFaturamento > 0 ? (saldoRealizado / totalFaturamento) * 100 : 0;
        const comprometimento = totalFaturamento > 0 ? (totalDespesasGeral / totalFaturamento) * 100 : 0;

        // Atualizar KPIs
        const fmtMoeda = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

        const elFat = document.getElementById('kpiRelDesp_Faturamento');
        const elPagas = document.getElementById('kpiRelDesp_Pagas');
        const elPend = document.getElementById('kpiRelDesp_Pendentes');
        const elTotal = document.getElementById('kpiRelDesp_Total');

        if (elFat) elFat.textContent = fmtMoeda(totalFaturamento);
        if (elPagas) elPagas.textContent = fmtMoeda(totalDespesasPagas);
        if (elPend) elPend.textContent = fmtMoeda(totalDespesasPendentes);
        if (elTotal) elTotal.textContent = fmtMoeda(totalDespesasGeral);
        
        const elSaldo = document.getElementById('kpiRelDesp_Saldo');
        const cardSaldo = document.getElementById('cardRelDesp_Saldo');
        const iconSaldo = document.getElementById('iconRelDesp_Saldo');
        const labelSaldo = document.getElementById('labelRelDesp_Saldo');
        
        if (elSaldo) {
            elSaldo.textContent = fmtMoeda(saldoRealizado);
            if (saldoRealizado >= 0) {
                elSaldo.style.color = '#10B981';
                if (cardSaldo) cardSaldo.style.borderTopColor = '#10B981';
                if (iconSaldo) iconSaldo.textContent = '📈';
                if (labelSaldo) labelSaldo.textContent = 'Saldo Operacional (Lucro Realizado)';
            } else {
                elSaldo.style.color = '#EF4444';
                if (cardSaldo) cardSaldo.style.borderTopColor = '#EF4444';
                if (iconSaldo) iconSaldo.textContent = '📉';
                if (labelSaldo) labelSaldo.textContent = 'Déficit Operacional Realizado';
            }
        }

        const elMargem = document.getElementById('kpiRelDesp_Margem');
        if (elMargem) {
            elMargem.textContent = `${margemRealizada.toFixed(1)}%`;
            elMargem.style.color = margemRealizada >= 0 ? '#10B981' : '#EF4444';
        }

        // Renderizar Resumo DRE Gerencial
        renderizarDreResumo({
            totalFaturamento,
            totalFuncionarios,
            totalBoletos,
            totalAvulsas,
            totalDespesasPagas,
            totalDespesasPendentes,
            totalBoletosPendentes,
            totalComissoesPendentes,
            totalDespesasGeral,
            saldoRealizado,
            saldoProjetado,
            margemRealizada,
            comprometimento,
            fmtMoeda
        });

        // Renderizar Gráficos Comparativos
        renderizarGraficosDespesas(totalFaturamento, totalDespesasPagas, totalDespesasPendentes, saldoRealizado, categoriasValores, fmtMoeda);

        // Renderizar Tabela Detalhada
        renderizarTabelaDespesasRelatorio(despesasFiltradas, totalDespesasPagas, totalDespesasPendentes, totalDespesasGeral, fmtMoeda);

        // Atualizar contador
        const elReg = document.getElementById('despesasTotalRegistros');
        if (elReg) elReg.textContent = `${despesasFiltradas.length} registro(s) encontrado(s)`;

        // Salvar dados para exportação
        dadosExportacao.despesas = {
            dataInicio,
            dataFim,
            filtroTipo,
            filtroCategoria,
            filtroStatus,
            totalFaturamento,
            totalDespesasPagas,
            totalDespesasPendentes,
            totalBoletosPendentes,
            totalComissoesPendentes,
            totalDespesasGeral,
            saldoRealizado,
            margemRealizada,
            totalFuncionarios,
            totalBoletos,
            totalAvulsas,
            itens: despesasFiltradas
        };
        dadosCarregados.despesas = true;

    } catch (error) {
        console.error('Erro ao carregar relatório de despesas:', error);
        mostrarNotificacao('Erro ao carregar relatório de despesas!', 'error');
        if (container) {
            container.innerHTML = '<div style="text-align: center; padding: 30px; color: #dc3545;">Erro ao carregar dados de despesas. Tente novamente.</div>';
        }
    }
}

function renderizarDreResumo(dados) {
    const container = document.getElementById('dreResumoContainer');
    if (!container) return;

    const { totalFaturamento, totalFuncionarios, totalBoletos, totalAvulsas, totalDespesasPagas, totalDespesasPendentes, totalBoletosPendentes, totalComissoesPendentes, saldoRealizado, saldoProjetado, margemRealizada, comprometimento, fmtMoeda } = dados;

    container.innerHTML = `
        <div style="background: #FFFFFF; border: 1px solid var(--border); border-radius: 10px; padding: 18px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; border-bottom: 1px solid var(--border); padding-bottom: 10px; flex-wrap: wrap; gap: 8px;">
                <h4 style="margin: 0; font-size: 15px; color: var(--dark); border-bottom: none; padding-bottom: 0;">
                    📑 DRE Gerencial Sintético (Demonstrativo do Resultado no Período)
                </h4>
                <span style="font-size: 12px; color: var(--gray); font-weight: 600;">
                    Comprometimento das Despesas: <strong style="color: ${comprometimento > 60 ? '#dc2626' : '#059669'};">${comprometimento.toFixed(1)}%</strong>
                </span>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px; font-size: 13px;">
                <div style="line-height: 2.1;">
                    <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding: 4px 0;">
                        <span><strong style="color: #059669;">(+) Faturamento Bruto de Vendas:</strong></span>
                        <strong style="color: #059669;">${fmtMoeda(totalFaturamento)}</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding: 4px 0;">
                        <span><span style="color: #4338ca;">(-) Funcionários (Salários & Comissões):</span></span>
                        <span style="color: #4338ca; font-weight: 600;">${fmtMoeda(totalFuncionarios)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding: 4px 0;">
                        <span><span style="color: #b45309;">(-) Boletos / Fornecedores:</span></span>
                        <span style="color: #b45309; font-weight: 600;">${fmtMoeda(totalBoletos)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding: 4px 0;">
                        <span><span style="color: #dc2626;">(-) Despesas Avulsas / Operacionais:</span></span>
                        <span style="color: #dc2626; font-weight: 600;">${fmtMoeda(totalAvulsas)}</span>
                    </div>
                </div>

                <div style="line-height: 2.1;">
                    <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding: 4px 0;">
                        <span><strong style="color: #dc2626;">(=) Total Despesas Realizadas (Pagas):</strong></span>
                        <strong style="color: #dc2626;">${fmtMoeda(totalDespesasPagas)}</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding: 4px 0; background: ${saldoRealizado >= 0 ? '#f0fdf4' : '#fef2f2'}; border-radius: 4px; padding-left: 6px; padding-right: 6px;">
                        <span><strong style="color: ${saldoRealizado >= 0 ? '#15803d' : '#b91c1c'};">(=) Resultado Líquido Realizado:</strong></span>
                        <strong style="color: ${saldoRealizado >= 0 ? '#15803d' : '#b91c1c'};">${fmtMoeda(saldoRealizado)} (${margemRealizada.toFixed(1)}%)</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding: 4px 0;">
                        <span><span style="color: #d97706;">(-) Obrigações Pendentes (A Pagar):</span></span>
                        <span style="color: #d97706; font-weight: 600;">${fmtMoeda(totalDespesasPendentes)}</span>
                    </div>
                    ${(totalBoletosPendentes > 0 || totalComissoesPendentes > 0) ? `
                    <div style="display: flex; justify-content: space-between; padding: 3px 6px; margin: 3px 0; background: #fffbeb; border-radius: 4px; font-size: 11px; color: #92400e; border: 1px dashed #fde68a;">
                        <span>• Boletos a Pagar: <strong>${fmtMoeda(totalBoletosPendentes)}</strong></span>
                        <span>• Comissões Pendentes: <strong>${fmtMoeda(totalComissoesPendentes)}</strong></span>
                    </div>
                    ` : ''}
                    <div style="display: flex; justify-content: space-between; padding: 4px 0; background: #f8fafc; border-radius: 4px; padding-left: 6px; padding-right: 6px;">
                        <span><strong style="color: #0f172a;">(=) Saldo Final Projetado:</strong></span>
                        <strong style="color: #0f172a;">${fmtMoeda(saldoProjetado)}</strong>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function renderizarGraficosDespesas(faturamento, pagas, pendentes, saldoRealizado, categoriasValores, fmtMoeda) {
    // 1. Gráfico Comparativo: Faturamento x Despesas Pagas x Despesas Pendentes x Saldo
    const ctxComp = document.getElementById('chartComparativoDespesas')?.getContext('2d');
    if (ctxComp) {
        if (chartComparativoDespesas) chartComparativoDespesas.destroy();
        chartComparativoDespesas = new Chart(ctxComp, {
            type: 'bar',
            data: {
                labels: ['Faturamento (Vendas)', 'Despesas Pagas', 'Despesas Pendentes', 'Resultado Líquido'],
                datasets: [{
                    label: 'Valor (R$)',
                    data: [faturamento, pagas, pendentes, saldoRealizado],
                    backgroundColor: ['#10B981', '#EF4444', '#F59E0B', (saldoRealizado >= 0 ? '#2563EB' : '#DC2626')],
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: ctx => ` ${ctx.label}: ${fmtMoeda(ctx.parsed.y)}`
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { callback: v => 'R$ ' + Number(v).toFixed(0) }
                    }
                }
            }
        });
    }

    // 2. Gráfico de Rosca: Categorias de Despesas
    const ctxCat = document.getElementById('chartCategoriasDespesas')?.getContext('2d');
    if (ctxCat) {
        if (chartCategoriasDespesas) chartCategoriasDespesas.destroy();
        const catLabels = Object.keys(categoriasValores);
        const catData = Object.values(categoriasValores);

        const coresPaleta = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#6366F1', '#14B8A6', '#64748B'];

        chartCategoriasDespesas = new Chart(ctxCat, {
            type: 'doughnut',
            data: {
                labels: catLabels.length > 0 ? catLabels : ['Nenhuma Despesa'],
                datasets: [{
                    data: catData.length > 0 ? catData : [0],
                    backgroundColor: coresPaleta.slice(0, Math.max(catLabels.length, 1))
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { boxWidth: 12, font: { size: 11 } }
                    },
                    tooltip: {
                        callbacks: {
                            label: ctx => ` ${ctx.label}: ${fmtMoeda(ctx.parsed)}`
                        }
                    }
                }
            }
        });
    }
}

function renderizarTabelaDespesasRelatorio(itens, totalPagas, totalPendentes, totalGeral, fmtMoeda) {
    const container = document.getElementById('despesasContainer');
    if (!container) return;

    if (itens.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 35px; color: var(--gray);">Nenhuma despesa encontrada para os filtros selecionados.</div>';
        return;
    }

    let html = `
        <table class="table-relatorio">
            <thead>
                <tr>
                    <th style="width: 105px;">Data</th>
                    <th>Descrição / Motivo</th>
                    <th>Categoria</th>
                    <th style="text-align: center; width: 165px;">Classificação / Origem</th>
                    <th style="text-align: center; width: 110px;">Status</th>
                    <th style="text-align: right; width: 130px;">Valor</th>
                </tr>
            </thead>
            <tbody>
                ${itens.map(item => {
                    const dataFmt = item.data ? item.data.split('-').reverse().join('/') : '-';
                    const isPago = item.status === 'pago';
                    const statusBadge = isPago
                        ? '<span class="badge-status-pago">🟢 Pago</span>'
                        : '<span class="badge-status-pendente">🟡 Pendente</span>';
                    
                    return `
                        <tr>
                            <td><strong>${dataFmt}</strong></td>
                            <td>${item.descricao || '-'}</td>
                            <td>${item.categoria || 'Outros'}</td>
                            <td style="text-align: center;"><span class="${item.tipoBadge}">${item.tipoLabel}</span></td>
                            <td style="text-align: center;">${statusBadge}</td>
                            <td style="text-align: right; font-weight: 700; color: ${isPago ? '#111827' : '#d97706'};">${fmtMoeda(item.valor)}</td>
                        </tr>
                    `;
                }).join('')}
                <tr class="total-row" style="background: #f8fafc; font-weight: 700;">
                    <td colspan="3"><strong>RESUMO DOS TOTAIS</strong></td>
                    <td style="text-align: center; color: #155724;">Pagas: ${fmtMoeda(totalPagas)}</td>
                    <td style="text-align: center; color: #856404;">Pendentes: ${fmtMoeda(totalPendentes)}</td>
                    <td style="text-align: right; color: #dc2626; font-size: 14px;">Total: ${fmtMoeda(totalGeral)}</td>
                </tr>
            </tbody>
        </table>
    `;

    container.innerHTML = html;
}

// =====================================================
// REGISTRO DE INVENTÁRIO
// =====================================================

let produtosInventarioRaw = [];
let inventarioOrdenacaoAtual = { coluna: 'nome', direcao: 'asc' };
let listenersInventarioConfigurados = false;

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    if (window.Security && typeof window.Security.sanitizeHtml === 'function') {
        return window.Security.sanitizeHtml(String(str));
    }
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function carregarRegistroInventario() {
    const container = document.getElementById('inventarioContainer');
    if (!container) return;

    try {
        container.innerHTML = `
            <div style="text-align: center; padding: 35px 20px; color: var(--gray);">
                <div style="border: 3px solid #f3f3f3; border-top: 3px solid var(--primary); border-radius: 50%; width: 32px; height: 32px; animation: spin 1s linear infinite; margin: 0 auto 12px;"></div>
                <p style="font-size: 13.5px; margin: 0; font-weight: 500;">Carregando posição do estoque e dados financeiros...</p>
            </div>
        `;

        const { data: produtos, error } = await supabaseClient
            .from('produtos')
            .select('id, codigo, nome, modelo, marca, categoria, valor_compra, valor_venda, estoque, estoque_total, ativo, tipo, codigos_barras')
            .order('nome', { ascending: true });

        if (error) throw error;

        // Filtrar apenas produtos físicos (exclui serviços que não possuem saldo físico de estoque)
        produtosInventarioRaw = (produtos || []).filter(p => {
            if (p.tipo === 'servico') return false;
            // Se o produto for explicitamente serviço e não tiver custo, não compõe inventário físico
            if ((p.nome || '').trim().toLowerCase() === 'serviço' && (!p.valor_compra || Number(p.valor_compra) === 0)) return false;
            return true;
        });

        // Preencher select de categorias dinamicamente
        const selCategoria = document.getElementById('inventarioFiltroCategoria');
        if (selCategoria) {
            const categoriaAtual = selCategoria.value;
            const categoriasSet = new Set();
            produtosInventarioRaw.forEach(p => {
                const cat = (p.categoria || '').trim();
                if (cat) categoriasSet.add(cat);
            });
            const categoriasOrdenadas = Array.from(categoriasSet).sort((a, b) => a.localeCompare(b, 'pt-BR'));

            selCategoria.innerHTML = '<option value="">Todas as Categorias</option>';
            categoriasOrdenadas.forEach(c => {
                selCategoria.innerHTML += `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`;
            });
            if (categoriaAtual && categoriasSet.has(categoriaAtual)) {
                selCategoria.value = categoriaAtual;
            }
        }

        // Configurar listeners de filtragem automática
        configurarListenersInventario();

        dadosCarregados.inventario = true;
        aplicarFiltrosInventario();

    } catch (err) {
        console.error('Erro ao carregar registro de inventário:', err);
        container.innerHTML = `
            <div style="text-align: center; padding: 30px; color: #dc2626;">
                <p style="font-weight: 600; font-size: 14px; margin-bottom: 6px;">❌ Erro ao consultar dados de estoque</p>
                <small style="color: #64748b;">${escapeHtml(err.message || 'Verifique sua conexão ou tente novamente.')}</small><br>
                <button class="btn-primary" onclick="carregarRegistroInventario()" style="margin-top: 12px; font-size: 12px; padding: 6px 14px;">Tentar Novamente</button>
            </div>
        `;
        dadosCarregados.inventario = false;
    }
}

function configurarListenersInventario() {
    if (listenersInventarioConfigurados) return;
    listenersInventarioConfigurados = true;

    const elSaldo = document.getElementById('inventarioFiltroSaldo');
    const elCat = document.getElementById('inventarioFiltroCategoria');
    const elProd = document.getElementById('inventarioFiltroProduto');
    const elCod = document.getElementById('inventarioFiltroCodigoRef');
    const elOrd = document.getElementById('inventarioOrdenacao');

    if (elSaldo) elSaldo.addEventListener('change', aplicarFiltrosInventario);
    if (elCat) elCat.addEventListener('change', aplicarFiltrosInventario);
    if (elOrd) elOrd.addEventListener('change', () => {
        const val = elOrd.value;
        const [col, dir] = val.split('_');
        inventarioOrdenacaoAtual = { coluna: col, direcao: dir };
        aplicarFiltrosInventario();
    });

    let timeoutBusca = null;
    const dispararBusca = () => {
        clearTimeout(timeoutBusca);
        timeoutBusca = setTimeout(aplicarFiltrosInventario, 250);
    };
    if (elProd) elProd.addEventListener('input', dispararBusca);
    if (elCod) elCod.addEventListener('input', dispararBusca);
}

function aplicarFiltrosInventario() {
    const container = document.getElementById('inventarioContainer');
    if (!container) return;

    const filtroSaldo = document.getElementById('inventarioFiltroSaldo')?.value || 'positivo';
    const filtroCategoria = document.getElementById('inventarioFiltroCategoria')?.value || '';
    const filtroProduto = (document.getElementById('inventarioFiltroProduto')?.value || '').trim().toLowerCase();
    const filtroCodigoRef = (document.getElementById('inventarioFiltroCodigoRef')?.value || '').trim().toLowerCase();

    // Helper resiliente para obter o saldo real (suporta estoque_total e estoque)
    const obterSaldoProd = (p) => {
        if (p.estoque_total !== null && p.estoque_total !== undefined) {
            return Number(p.estoque_total);
        }
        if (p.estoque !== null && p.estoque !== undefined) {
            return Number(p.estoque);
        }
        return 0;
    };

    // 1. Filtrar produtos
    const produtosFiltrados = produtosInventarioRaw.filter(p => {
        const saldo = obterSaldoProd(p);

        // Filtro de Saldo
        if (filtroSaldo === 'positivo' && saldo <= 0) return false;
        if (filtroSaldo === 'zero' && saldo !== 0) return false;
        if (filtroSaldo === 'negativo' && saldo >= 0) return false;
        // 'todos' inclui qualquer saldo

        // Filtro por Categoria
        if (filtroCategoria && (p.categoria || '') !== filtroCategoria) return false;

        // Filtro por Produto (Nome/Descrição)
        if (filtroProduto) {
            const nomeStr = (p.nome || '').toLowerCase();
            const descStr = (p.descricao || '').toLowerCase();
            if (!nomeStr.includes(filtroProduto) && !descStr.includes(filtroProduto)) {
                return false;
            }
        }

        // Filtro por Código ou Referência
        if (filtroCodigoRef) {
            const codStr = (p.codigo || '').toLowerCase();
            const modStr = (p.modelo || '').toLowerCase();
            const marStr = (p.marca || '').toLowerCase();
            let barrasMatch = false;
            if (Array.isArray(p.codigos_barras)) {
                barrasMatch = p.codigos_barras.some(b => String(b).toLowerCase().includes(filtroCodigoRef));
            } else if (p.codigos_barras) {
                barrasMatch = String(p.codigos_barras).toLowerCase().includes(filtroCodigoRef);
            }
            if (!codStr.includes(filtroCodigoRef) && !modStr.includes(filtroCodigoRef) && !marStr.includes(filtroCodigoRef) && !barrasMatch) {
                return false;
            }
        }

        return true;
    });

    // 2. Mapear cálculos financeiros para cada produto
    const itensCalculados = produtosFiltrados.map(p => {
        const saldo = obterSaldoProd(p);
        const custoUnit = Number(p.valor_compra) || 0;
        const vendaUnit = Number(p.valor_venda) || 0;
        const totalCusto = saldo * custoUnit;
        const totalVenda = saldo * vendaUnit;
        const lucroPotencial = totalVenda - totalCusto;
        
        let referencia = p.modelo ? (p.marca ? `${p.modelo} (${p.marca})` : p.modelo) : (p.marca || '-');
        if (referencia === '-' && Array.isArray(p.codigos_barras) && p.codigos_barras.length > 0) {
            referencia = p.codigos_barras[0];
        }

        return {
            id: p.id,
            codigo: p.codigo || '-',
            nome: p.nome || 'Produto sem nome',
            referencia: referencia,
            categoria: p.categoria || 'Geral',
            saldo: saldo,
            custoUnit: custoUnit,
            totalCusto: totalCusto,
            vendaUnit: vendaUnit,
            totalVenda: totalVenda,
            lucroPotencial: lucroPotencial
        };
    });

    // 3. Totais Consolidados (respeitando os filtros aplicados)
    let totalQtd = 0;
    let totalCustoGeral = 0;
    let totalVendaGeral = 0;
    let totalLucroGeral = 0;

    itensCalculados.forEach(item => {
        totalQtd += item.saldo;
        totalCustoGeral += item.totalCusto;
        totalVendaGeral += item.totalVenda;
        totalLucroGeral += item.lucroPotencial;
    });

    const margemBrutaGeral = totalVendaGeral > 0 ? ((totalLucroGeral / totalVendaGeral) * 100).toFixed(1) : '0.0';

    const formatarMoedaLocal = (valor) => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    // 4. Atualizar Indicadores Financeiros no Topo (KPIs)
    const elKpiCusto = document.getElementById('kpiInventarioTotalCusto');
    const elKpiVenda = document.getElementById('kpiInventarioTotalVenda');
    const elKpiLucro = document.getElementById('kpiInventarioLucroPotencial');
    const elKpiQtd = document.getElementById('kpiInventarioQtdTotal');
    const elTotalReg = document.getElementById('inventarioTotalRegistros');

    if (elKpiCusto) elKpiCusto.textContent = formatarMoedaLocal(totalCustoGeral);
    if (elKpiVenda) elKpiVenda.textContent = formatarMoedaLocal(totalVendaGeral);
    if (elKpiLucro) {
        elKpiLucro.textContent = formatarMoedaLocal(totalLucroGeral);
        elKpiLucro.style.color = totalLucroGeral >= 0 ? '#10B981' : '#EF4444';
        const labelLucro = document.getElementById('labelInventarioLucroPotencial');
        if (labelLucro) labelLucro.innerHTML = `Lucro bruto potencial <span style="font-size: 11px; font-weight: 700; color: #6b7280; margin-left: 4px;">(${margemBrutaGeral}%)</span>`;
    }
    if (elKpiQtd) {
        elKpiQtd.textContent = totalQtd.toLocaleString('pt-BR');
        const labelQtd = document.getElementById('labelInventarioQtdTotal');
        if (labelQtd) labelQtd.innerHTML = `Quantidade total de produtos <span style="font-size: 11px; font-weight: 700; color: #6b7280; margin-left: 4px;">(${itensCalculados.length} itens)</span>`;
    }
    if (elTotalReg) {
        elTotalReg.textContent = `${itensCalculados.length} produto(s) listado(s)`;
    }

    // 5. Ordenação
    const col = inventarioOrdenacaoAtual.coluna;
    const dir = inventarioOrdenacaoAtual.direcao === 'desc' ? -1 : 1;

    itensCalculados.sort((a, b) => {
        let valA = a[col];
        let valB = b[col];

        if (typeof valA === 'string') {
            return dir * valA.localeCompare(valB, 'pt-BR');
        }
        return dir * ((Number(valA) || 0) - (Number(valB) || 0));
    });

    // 6. Armazenar para Exportação
    const labelsSaldo = {
        positivo: 'Saldo positivo (> 0)',
        todos: 'Todos os produtos',
        zero: 'Saldo zero (= 0)',
        negativo: 'Saldo negativo (< 0)'
    };
    dadosExportacao.inventario = {
        itens: itensCalculados,
        totalQtd: totalQtd,
        totalCusto: totalCustoGeral,
        totalVenda: totalVendaGeral,
        totalLucro: totalLucroGeral,
        margemGeral: margemBrutaGeral,
        filtroSaldoLabel: labelsSaldo[filtroSaldo] || filtroSaldo,
        filtroCategoria: filtroCategoria || 'Todas as Categorias',
        dataExportacao: new Date().toISOString()
    };

    // 7. Renderizar Tabela
    if (itensCalculados.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--gray); background: #f8fafc; border-radius: 8px; border: 1px dashed var(--border);">
                <div style="font-size: 32px; margin-bottom: 8px;">📦</div>
                <p style="font-size: 14px; font-weight: 600; color: var(--dark); margin-bottom: 4px;">Nenhum produto encontrado</p>
                <span style="font-size: 12px; color: var(--gray);">Tente ajustar o filtro de saldo ou termos de busca para visualizar os registros.</span>
            </div>
        `;
        return;
    }

    const renderHeaderTh = (colunaKey, titulo, align = 'left') => {
        const isAtiva = inventarioOrdenacaoAtual.coluna === colunaKey;
        const setinha = isAtiva ? (inventarioOrdenacaoAtual.direcao === 'asc' ? ' ▲' : ' ▼') : '';
        const bgAtivo = isAtiva ? 'background: rgba(255, 255, 255, 0.18);' : '';
        return `
            <th style="text-align: ${align}; cursor: pointer; user-select: none; ${bgAtivo}" onclick="ordenarInventarioPor('${colunaKey}')" title="Clique para ordenar por ${titulo}">
                ${titulo}<span style="font-size: 10px;">${setinha}</span>
            </th>
        `;
    };

    let html = `
        <table class="table-relatorio" style="min-width: 980px;">
            <thead>
                <tr>
                    ${renderHeaderTh('codigo', 'Código', 'left')}
                    ${renderHeaderTh('nome', 'Descrição do Produto', 'left')}
                    ${renderHeaderTh('referencia', 'Referência', 'left')}
                    ${renderHeaderTh('categoria', 'Grupo / Categoria', 'left')}
                    ${renderHeaderTh('saldo', 'Saldo Atual', 'center')}
                    ${renderHeaderTh('custoUnit', 'Custo Unit.', 'right')}
                    ${renderHeaderTh('totalCusto', 'Valor Total Custo', 'right')}
                    ${renderHeaderTh('vendaUnit', 'Preço Venda Unit.', 'right')}
                    ${renderHeaderTh('totalVenda', 'Valor Total Venda', 'right')}
                    ${renderHeaderTh('lucroPotencial', 'Lucro Potencial', 'right')}
                </tr>
            </thead>
            <tbody>
                ${itensCalculados.map(p => {
                    let badgeSaldo;
                    if (p.saldo > 0) {
                        badgeSaldo = `<span class="badge-status-pago" style="font-size: 12px; padding: 2px 8px;">${p.saldo}</span>`;
                    } else if (p.saldo === 0) {
                        badgeSaldo = `<span style="background: #e2e8f0; color: #475569; padding: 2px 8px; border-radius: 12px; font-weight: 700; font-size: 11px;">0</span>`;
                    } else {
                        badgeSaldo = `<span style="background: #fee2e2; color: #b91c1c; padding: 2px 8px; border-radius: 12px; font-weight: 700; font-size: 11px;">${p.saldo}</span>`;
                    }

                    const corLucro = p.lucroPotencial >= 0 ? '#16a34a' : '#dc2626';

                    return `
                        <tr>
                            <td style="font-family: monospace; font-weight: 600; color: #475569;">${escapeHtml(p.codigo)}</td>
                            <td><strong style="color: #1e293b;">${escapeHtml(p.nome)}</strong></td>
                            <td style="color: #64748b; font-size: 12px;">${escapeHtml(p.referencia)}</td>
                            <td><span style="background: #f1f5f9; color: #334155; padding: 2px 6px; border-radius: 4px; font-size: 11.5px; border: 1px solid #e2e8f0;">${escapeHtml(p.categoria)}</span></td>
                            <td style="text-align: center;">${badgeSaldo}</td>
                            <td style="text-align: right; color: #475569;">${formatarMoedaLocal(p.custoUnit)}</td>
                            <td style="text-align: right; font-weight: 600; color: #1e3a8a;">${formatarMoedaLocal(p.totalCusto)}</td>
                            <td style="text-align: right; color: #475569;">${formatarMoedaLocal(p.vendaUnit)}</td>
                            <td style="text-align: right; font-weight: 600; color: #047857;">${formatarMoedaLocal(p.totalVenda)}</td>
                            <td style="text-align: right; font-weight: 700; color: ${corLucro};">${formatarMoedaLocal(p.lucroPotencial)}</td>
                        </tr>
                    `;
                }).join('')}
                <tr class="total-row" style="background: #f8fafc; font-size: 13.5px; border-top: 2px solid #cbd5e1;">
                    <td colspan="4" style="text-align: right;"><strong>TOTAL GERAL (${itensCalculados.length} itens):</strong></td>
                    <td style="text-align: center;"><strong style="font-size: 14px; color: #0f172a;">${totalQtd.toLocaleString('pt-BR')}</strong></td>
                    <td style="text-align: right; color: #64748b;">-</td>
                    <td style="text-align: right;"><strong style="color: #1e3a8a;">${formatarMoedaLocal(totalCustoGeral)}</strong></td>
                    <td style="text-align: right; color: #64748b;">-</td>
                    <td style="text-align: right;"><strong style="color: #047857;">${formatarMoedaLocal(totalVendaGeral)}</strong></td>
                    <td style="text-align: right;"><strong style="color: ${totalLucroGeral >= 0 ? '#16a34a' : '#dc2626'};">${formatarMoedaLocal(totalLucroGeral)}</strong></td>
                </tr>
            </tbody>
        </table>
    `;

    container.innerHTML = html;
}

function ordenarInventarioPor(coluna) {
    if (inventarioOrdenacaoAtual.coluna === coluna) {
        inventarioOrdenacaoAtual.direcao = inventarioOrdenacaoAtual.direcao === 'asc' ? 'desc' : 'asc';
    } else {
        inventarioOrdenacaoAtual.coluna = coluna;
        inventarioOrdenacaoAtual.direcao = (coluna === 'nome' || coluna === 'codigo' || coluna === 'categoria') ? 'asc' : 'desc';
    }

    const elOrd = document.getElementById('inventarioOrdenacao');
    if (elOrd) {
        const optionKey = `${inventarioOrdenacaoAtual.coluna}_${inventarioOrdenacaoAtual.direcao}`;
        if (elOrd.querySelector(`option[value="${optionKey}"]`)) {
            elOrd.value = optionKey;
        }
    }

    aplicarFiltrosInventario();
}

function limparFiltrosInventario() {
    const elSaldo = document.getElementById('inventarioFiltroSaldo');
    const elCat = document.getElementById('inventarioFiltroCategoria');
    const elProd = document.getElementById('inventarioFiltroProduto');
    const elCod = document.getElementById('inventarioFiltroCodigoRef');
    const elOrd = document.getElementById('inventarioOrdenacao');

    if (elSaldo) elSaldo.value = 'positivo';
    if (elCat) elCat.value = '';
    if (elProd) elProd.value = '';
    if (elCod) elCod.value = '';
    if (elOrd) elOrd.value = 'nome_asc';

    inventarioOrdenacaoAtual = { coluna: 'nome', direcao: 'asc' };
    aplicarFiltrosInventario();
}

// =====================================================
// EXPORTAÇÕES
// =====================================================

function formatarDataISO(dataStr) {
    if (!dataStr) return '';
    const soData = String(dataStr).split('T')[0].trim();
    const partes = soData.split('-');
    if (partes.length !== 3) return dataStr;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function exportarExcel(tipo) {
    if (!temPermissao('relatorios', 'exportar')) {
        mostrarNotificacao('Você não tem permissão para exportar dados!', 'error');
        return;
    }
    
    let dados = [];
    let nomeArquivo = '';
    
    switch(tipo) {
        case 'movimento':
            if (!dadosCarregados.movimento || !dadosExportacao.movimento) {
                mostrarNotificacao('Carregue o relatório de movimento primeiro!', 'warning');
                return;
            }
            const mov = dadosExportacao.movimento;
            const periodoLabel = formatarPeriodoMovimentoTexto(mov.dataInicio || mov.data, mov.dataFim || mov.data);
            dados = [
                ['RELATÓRIO DE MOVIMENTO DIÁRIO'],
                [periodoLabel],
                [''],
                ['ENTRADAS'],
                ['Nº', 'Data', 'Fornecedor', 'Total', 'Observação']
            ];
            mov.entradas.forEach(e => {
                dados.push([`#${e.id}`, formatarDataISO(e.data) || '-', e.clientes?.nome || '-', `R$ ${(Number(e.total) || 0).toFixed(2)}`, e.observacao || '-']);
            });
            const totalEntradas = mov.entradas.reduce((sum, e) => sum + (Number(e.total) || 0), 0);
            dados.push(['Total', '', '', `R$ ${totalEntradas.toFixed(2)}`, '']);
            dados.push(['']);
            dados.push(['SAÍDAS / VENDAS']);
            dados.push(['Nº', 'Data', 'Cliente', 'Total', 'Forma Pagamento']);
            mov.saidas.forEach(s => {
                dados.push([`#${s.id}`, formatarDataISO(s.data) || '-', s.clientes?.nome || s.cliente_nome || '-', `R$ ${(Number(s.total) || 0).toFixed(2)}`, s.forma_pagamento || '-']);
            });
            const totalSaidasDiretas = mov.saidas
                .filter(s => !ehVendaFiado(s.forma_pagamento))
                .reduce((sum, s) => sum + (Number(s.total) || 0), 0);
            const totalBaixasFiado = (mov.fiadoPags || []).reduce((sum, p) => sum + (Number(p.valor_pago) || 0), 0);
            const faturamentoLiquido = totalSaidasDiretas + totalBaixasFiado;
            dados.push(['Vendas Diretas Faturadas', '', '', `R$ ${totalSaidasDiretas.toFixed(2)}`, '']);
            if (mov.fiadoPags && mov.fiadoPags.length > 0) {
                dados.push(['']);
                dados.push(['RECEBIMENTOS / BAIXAS DE FIADO']);
                dados.push(['Nº', 'Data', 'Cliente', 'Valor Recebido', 'Forma Pagamento']);
                mov.fiadoPags.forEach(p => {
                    dados.push([`#${p.id}`, formatarDataISO(p.data_pagamento) || '-', p.clientes?.nome || p.cliente_nome || '-', `R$ ${(Number(p.valor_pago) || 0).toFixed(2)}`, p.forma_pagamento || 'Dinheiro']);
                });
                dados.push(['Total Recebido em Fiado', '', '', `R$ ${totalBaixasFiado.toFixed(2)}`, '']);
            }
            dados.push(['']);
            dados.push(['RESUMO']);
            dados.push(['Total Entradas (Compras)', `R$ ${totalEntradas.toFixed(2)}`]);
            dados.push(['Faturamento Líquido', `R$ ${faturamentoLiquido.toFixed(2)}`]);
            dados.push(['Saldo do Período', `R$ ${(faturamentoLiquido - totalEntradas).toFixed(2)}`]);
            nomeArquivo = `movimento_diario_${mov.data}`;
            break;
            
        case 'faturamento':
            if (!dadosCarregados.faturamento || !dadosExportacao.faturamento) {
                mostrarNotificacao('Carregue o relatório de faturamento primeiro!', 'warning');
                return;
            }
            const fat = dadosExportacao.faturamento;
            dados = [
                ['RELATÓRIO DE FATURAMENTO'],
                [`Plano: ${fat.plano.toUpperCase()}`],
                [`Período: ${formatarDataISO(fat.dataInicio) || 'Início'} a ${formatarDataISO(fat.dataFim) || 'Fim'}`],
                [''],
                ['Período', 'Valor (R$)', '% do Total']
            ];
            fat.labels.forEach((label, i) => {
                const percentual = fat.total > 0 ? ((fat.valores[i] / fat.total) * 100).toFixed(1) : 0;
                dados.push([label, `R$ ${fat.valores[i].toFixed(2)}`, `${percentual}%`]);
            });
            dados.push(['TOTAL', `R$ ${fat.total.toFixed(2)}`, '100%']);
            nomeArquivo = `faturamento_${new Date().toISOString().split('T')[0]}`;
            break;
            
        case 'vendas':
            if (!dadosCarregados.vendas || !dadosExportacao.vendas) {
                mostrarNotificacao('Carregue o relatório de vendas por produto primeiro!', 'warning');
                return;
            }
            const vend = dadosExportacao.vendas;
            dados = [
                ['RELATÓRIO DE VENDAS POR PRODUTO'],
                [`Período: ${vend.dataInicio || 'Início'} a ${vend.dataFim || 'Fim'}`],
                [''],
                ['Código', 'Produto', 'Categoria', 'Qtd Vendida', 'Total (R$)', '% do Total']
            ];
            vend.sorted.forEach(([nome, info]) => {
                const percentual = vend.totalGeral > 0 ? ((info.total / vend.totalGeral) * 100).toFixed(1) : 0;
                dados.push([info.codigo, nome, info.categoria, info.quantidade, `R$ ${info.total.toFixed(2)}`, `${percentual}%`]);
            });
            const totalQtd = vend.sorted.reduce((sum, item) => sum + item[1].quantidade, 0);
            dados.push(['TOTAL', '', '', totalQtd, `R$ ${vend.totalGeral.toFixed(2)}`, '100%']);
            nomeArquivo = `vendas_por_produto_${new Date().toISOString().split('T')[0]}`;
            break;
            
        case 'colaborador':
            if (!dadosExportacao.colaborador || dadosExportacao.colaborador.length === 0) {
                mostrarNotificacao('Carregue o relatório de comissões primeiro!', 'warning');
                return;
            }
            dados = [
                ['RELATÓRIO DE COMISSÕES POR COLABORADOR'],
                [`Período: ${document.getElementById('colabDataInicio').value || 'Início'} a ${document.getElementById('colabDataFim').value || 'Fim'}`],
                [''],
                ['Colaborador', 'Função', 'Vendas Realizadas', 'Comissão Base (%)', 'Total Faturado (R$)', 'Comissão Devida (R$)']
            ];
            dadosExportacao.colaborador.forEach(c => {
                dados.push([c.nome, c.funcao, c.qtdVendas, `${c.comissaoPct.toFixed(2)}%`, `R$ ${c.faturamentoTotal.toFixed(2)}`, `R$ ${c.comissaoGerada.toFixed(2)}`]);
            });
            nomeArquivo = `relatorio_comissoes_colaborador_${new Date().toISOString().split('T')[0]}`;
            break;

        case 'lucro':
            if (!dadosCarregados.lucro || !dadosExportacao.lucro) {
                mostrarNotificacao('Carregue o relatório de lucro primeiro!', 'warning');
                return;
            }
            const luc = dadosExportacao.lucro;
            dados = [
                ['RELATÓRIO DE GANHO X CUSTO (LUCRO REAL)'],
                [`Período: ${formatarDataISO(luc.dataInicio)} a ${formatarDataISO(luc.dataFim)}`],
                [''],
                ['Receita Total (Ganho)', `R$ ${luc.receitaTotal.toFixed(2)}`],
                ['Custo Total (Médio)', `R$ ${luc.custoTotal.toFixed(2)}`],
                ['Lucro Líquido', `R$ ${luc.lucroTotal.toFixed(2)}`],
                ['Margem Média', `${luc.margemTotal.toFixed(2)}%`],
                [''],
                ['Código', 'Produto', 'Qtd Vendida', 'Preço Venda Médio', 'Custo Médio Unit', 'Receita (Ganho)', 'Custo Total', 'Lucro Líquido', 'Margem (%)']
            ];
            luc.produtos.forEach(p => {
                const vMedio = p.quantidade > 0 ? (p.receita / p.quantidade) : 0;
                const cMedio = p.quantidade > 0 ? (p.custo / p.quantidade) : 0;
                const marg = p.receita > 0 ? (p.lucro / p.receita) * 100 : 0;
                dados.push([p.codigo, p.nome, p.quantidade, `R$ ${vMedio.toFixed(2)}`, `R$ ${cMedio.toFixed(2)}`, `R$ ${p.receita.toFixed(2)}`, `R$ ${p.custo.toFixed(2)}`, `R$ ${p.lucro.toFixed(2)}`, `${marg.toFixed(1)}%`]);
            });
            nomeArquivo = `relatorio_ganho_custo_lucro_${new Date().toISOString().split('T')[0]}`;
            break;

        case 'descontos':
            if (!dadosCarregados.descontos || !dadosExportacao.descontos) {
                mostrarNotificacao('Carregue o relatório de produtos com desconto primeiro!', 'warning');
                return;
            }
            const descData = dadosExportacao.descontos;
            dados = [
                ['RELATÓRIO DE PRODUTOS COM DESCONTO & AÇÕES PROMOCIONAIS'],
                [`Período: ${formatarDataISO(descData.dataInicio) || 'Início'} a ${formatarDataISO(descData.dataFim) || 'Fim'}`],
                [`Filtro Origem: ${descData.origemFiltro || 'Todas'}`],
                [`Total em Descontos Concedidos: R$ ${descData.totalDescontos.toFixed(2)}`],
                [`Total de Itens com Desconto: ${descData.totalItens}`],
                [`Total de Vendas com Desconto: ${descData.totalVendas}`],
                [''],
                ['Data', 'Venda', 'Código', 'Produto', 'Qtd', 'Preço Unit. Normal (R$)', 'Desconto Unit. (R$)', 'Desconto Total (R$)', 'Origem do Desconto', 'Subtotal Final (R$)', 'Cliente', 'Vendedor']
            ];
            descData.itens.forEach(it => {
                dados.push([
                    formatarDataISO(it.data),
                    `#${it.venda_id}`,
                    it.codigo || '-',
                    it.nome,
                    it.quantidade,
                    `R$ ${it.valor_unitario.toFixed(2)}`,
                    `R$ ${it.desconto_unitario.toFixed(2)}`,
                    `R$ ${it.desconto_total.toFixed(2)}`,
                    it.origem_desconto || 'Manual',
                    `R$ ${it.subtotal.toFixed(2)}`,
                    it.cliente || '-',
                    it.vendedor || '-'
                ]);
            });
            dados.push(['TOTAL', '', '', '', descData.totalQtd, '', '', `R$ ${descData.totalDescontos.toFixed(2)}`, '', `R$ ${descData.totalSubtotal.toFixed(2)}`, '', '']);
            nomeArquivo = `relatorio_descontos_promocoes_${new Date().toISOString().split('T')[0]}`;
            break;

        case 'despesas':
            if (!dadosCarregados.despesas || !dadosExportacao.despesas) {
                mostrarNotificacao('Carregue o relatório de despesas primeiro!', 'warning');
                return;
            }
            const despExp = dadosExportacao.despesas;
            dados = [
                ['RELATÓRIO DE DESPESAS & COMPARATIVO FINANCEIRO'],
                [`Período: ${formatarDataISO(despExp.dataInicio) || 'Início'} a ${formatarDataISO(despExp.dataFim) || 'Fim'}`],
                [`Filtros: Tipo: ${despExp.filtroTipo} | Categoria: ${despExp.filtroCategoria} | Status: ${despExp.filtroStatus}`],
                [''],
                ['BALANÇO COMPARATIVO FINANCEIRO'],
                ['Faturamento Total (Vendas no Período)', `R$ ${despExp.totalFaturamento.toFixed(2)}`],
                ['Despesas Pagas (Quitadas)', `R$ ${despExp.totalDespesasPagas.toFixed(2)}`],
                ['Despesas Pendentes (A Pagar)', `R$ ${despExp.totalDespesasPendentes.toFixed(2)}`],
                ['  • Boletos de Fornecedores a Pagar', `R$ ${(despExp.totalBoletosPendentes || 0).toFixed(2)}`],
                ['  • Comissões de Vendedores Pendentes', `R$ ${(despExp.totalComissoesPendentes || 0).toFixed(2)}`],
                ['Total Geral de Despesas', `R$ ${despExp.totalDespesasGeral.toFixed(2)}`],
                ['Resultado Operacional Líquido Realizado', `R$ ${despExp.saldoRealizado.toFixed(2)}`],
                ['Margem Líquida Realizada', `${despExp.margemRealizada.toFixed(2)}%`],
                [''],
                ['DESPESAS POR CLASSIFICAÇÃO'],
                ['Funcionários (Salários / Comissões)', `R$ ${despExp.totalFuncionarios.toFixed(2)}`],
                ['Boletos de Fornecedores', `R$ ${despExp.totalBoletos.toFixed(2)}`],
                ['Despesas Avulsas / Operacionais', `R$ ${despExp.totalAvulsas.toFixed(2)}`],
                [''],
                ['DETALHAMENTO DAS DESPESAS'],
                ['Data', 'Descrição', 'Categoria', 'Classificação / Origem', 'Status', 'Valor (R$)']
            ];
            despExp.itens.forEach(item => {
                dados.push([
                    formatarDataISO(item.data),
                    `"${(item.descricao || '').replace(/"/g, '""')}"`,
                    item.categoria || '-',
                    item.tipoLabel || '-',
                    item.status === 'pago' ? 'Pago' : 'Pendente',
                    `R$ ${item.valor.toFixed(2)}`
                ]);
            });
            dados.push(['TOTAL GERAL', '', '', '', '', `R$ ${despExp.totalDespesasGeral.toFixed(2)}`]);
            nomeArquivo = `relatorio_despesas_comparativo_${new Date().toISOString().split('T')[0]}`;
            break;

        case 'inventario':
            if (!dadosExportacao.inventario || !dadosExportacao.inventario.itens || dadosExportacao.inventario.itens.length === 0) {
                mostrarNotificacao('Nenhum produto no registro de inventário para exportar!', 'warning');
                return;
            }
            const invExp = dadosExportacao.inventario;
            dados = [
                ['RELATÓRIO DE REGISTRO DE INVENTÁRIO'],
                [`Filtro de Saldo: ${invExp.filtroSaldoLabel}`],
                [`Categoria: ${invExp.filtroCategoria}`],
                [`Data de Emissão: ${new Date().toLocaleString('pt-BR')}`],
                [''],
                ['Código', 'Descrição do Produto', 'Referência', 'Grupo / Categoria', 'Saldo Atual', 'Custo Unitário (R$)', 'Valor Total Custo (R$)', 'Preço Venda Unitário (R$)', 'Valor Total Venda (R$)', 'Lucro Bruto Potencial (R$)']
            ];

            invExp.itens.forEach(p => {
                dados.push([
                    `"${String(p.codigo || '').replace(/"/g, '""')}"`,
                    `"${String(p.nome || '').replace(/"/g, '""')}"`,
                    `"${String(p.referencia || '').replace(/"/g, '""')}"`,
                    `"${String(p.categoria || '').replace(/"/g, '""')}"`,
                    p.saldo,
                    p.custoUnit.toFixed(2).replace('.', ','),
                    p.totalCusto.toFixed(2).replace('.', ','),
                    p.vendaUnit.toFixed(2).replace('.', ','),
                    p.totalVenda.toFixed(2).replace('.', ','),
                    p.lucroPotencial.toFixed(2).replace('.', ',')
                ]);
            });

            dados.push(['']);
            dados.push([
                'TOTAL GERAL',
                `${invExp.itens.length} produto(s)`,
                '',
                '',
                invExp.totalQtd,
                '',
                invExp.totalCusto.toFixed(2).replace('.', ','),
                '',
                invExp.totalVenda.toFixed(2).replace('.', ','),
                invExp.totalLucro.toFixed(2).replace('.', ',')
            ]);
            dados.push(['Margem Bruta Potencial', `${invExp.margemGeral}%`]);

            nomeArquivo = `registro_inventario_${new Date().toISOString().split('T')[0]}`;
            break;
            
        default:
            mostrarNotificacao('Tipo de exportação inválido', 'error');
            return;
    }
    
    if (dados.length === 0) {
        mostrarNotificacao('Nenhum dado para exportar', 'warning');
        return;
    }
    
    try {
        const csv = dados.map(row => row.join(';')).join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.href = url;
        link.setAttribute('download', `${nomeArquivo}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        mostrarNotificacao('Exportação concluída!', 'success');
    } catch (error) {
        console.error('Erro ao exportar Excel:', error);
        mostrarNotificacao('Erro ao exportar dados', 'error');
    }
}

// =====================================================
// EXPORTAR PDF — usa janela de impressão nativa
// ✅ Substitui html2canvas que gerava PDF em branco
//    por causa de: elemento fora da viewport, <style>
//    interno ignorado e incompatibilidade com display:grid
// =====================================================

function exportarPDF(tipo) {
    if (!temPermissao('relatorios', 'exportar')) {
        mostrarNotificacao('Você não tem permissão para exportar dados!', 'error');
        return;
    }

    let container = null;
    let titulo = '';
    let subtitulo = '';

    switch (tipo) {
        case 'movimento':
            if (!dadosCarregados.movimento) {
                mostrarNotificacao('Carregue o relatório de movimento primeiro!', 'warning');
                return;
            }
            container = document.getElementById('movimentoContainer');
            titulo = 'Relatório de Movimento Diário';
            subtitulo = formatarPeriodoMovimentoTexto(dadosExportacao.movimento?.dataInicio || dadosExportacao.movimento?.data, dadosExportacao.movimento?.dataFim || dadosExportacao.movimento?.data);
            break;

        case 'faturamento':
            if (!dadosCarregados.faturamento) {
                mostrarNotificacao('Carregue o relatório de faturamento primeiro!', 'warning');
                return;
            }
            container = document.getElementById('faturamentoContainer');
            titulo = 'Relatório de Faturamento';
            const fatData = dadosExportacao.faturamento;
            subtitulo = `Plano: ${fatData?.plano || ''} | Período: ${formatarDataISO(fatData?.dataInicio) || 'Início'} a ${formatarDataISO(fatData?.dataFim) || 'Fim'}`;
            break;

        case 'vendas':
            if (!dadosCarregados.vendas) {
                mostrarNotificacao('Carregue o relatório de vendas por produto primeiro!', 'warning');
                return;
            }
            container = document.getElementById('vendasProdutoContainer');
            titulo = 'Relatório de Vendas por Produto';
            const v = dadosExportacao.vendas;
            subtitulo = `Período: ${v?.dataInicio || 'início'} a ${v?.dataFim || 'fim'}`;
            break;
            
        case 'colaborador':
            if (!dadosExportacao.colaborador || dadosExportacao.colaborador.length === 0) {
                mostrarNotificacao('Carregue o relatório de comissões primeiro!', 'warning');
                return;
            }
            container = document.getElementById('colaboradorContainer');
            titulo = 'Relatório de Comissões por Colaborador';
            subtitulo = `Período: ${document.getElementById('colabDataInicio').value || 'Início'} a ${document.getElementById('colabDataFim').value || 'Fim'}`;
            break;

        case 'lucro':
            if (!dadosCarregados.lucro) {
                mostrarNotificacao('Carregue o relatório de lucro primeiro!', 'warning');
                return;
            }
            container = document.getElementById('lucroContainer');
            titulo = 'Relatório de Ganho X Custo (Lucro Real)';
            const lData = dadosExportacao.lucro;
            subtitulo = `Período: ${formatarDataISO(lData?.dataInicio) || 'Início'} a ${formatarDataISO(lData?.dataFim) || 'Fim'}`;
            break;

        case 'descontos':
            if (!dadosCarregados.descontos) {
                mostrarNotificacao('Carregue o relatório de descontos primeiro!', 'warning');
                return;
            }
            const visaoCampanhas = document.getElementById('descontosProdutosCampanhasContainer')?.style.display !== 'none';
            if (visaoCampanhas) {
                container = document.getElementById('descontosProdutosCampanhasContainer');
                titulo = 'Relatório de Produtos em Campanhas Promocionais';
                subtitulo = `Gerado em: ${new Date().toLocaleDateString('pt-BR')}`;
            } else {
                container = document.getElementById('descontosVendasContainer');
                titulo = 'Relatório de Produtos com Desconto & Ações Promocionais';
                const dData = dadosExportacao.descontos;
                subtitulo = `Período: ${formatarDataISO(dData?.dataInicio) || 'Início'} a ${formatarDataISO(dData?.dataFim) || 'Fim'} | Origem: ${dData?.origemFiltro || 'Todas'}`;
            }
            break;

        case 'despesas':
            if (!dadosCarregados.despesas) {
                mostrarNotificacao('Carregue o relatório de despesas primeiro!', 'warning');
                return;
            }
            const dreHtml = document.getElementById('dreResumoContainer')?.innerHTML || '';
            const tabelaHtml = document.getElementById('despesasContainer')?.innerHTML || '';
            container = {
                innerHTML: `
                    <div style="margin-bottom: 20px;">
                        ${dreHtml}
                    </div>
                    <div>
                        <h4 style="margin: 15px 0 10px 0; font-size: 14px;">Detalhamento de Todas as Despesas</h4>
                        ${tabelaHtml}
                    </div>
                `
            };
            titulo = 'Relatório de Despesas & Balanço Financeiro';
            const dExp = dadosExportacao.despesas;
            subtitulo = `Período: ${formatarDataISO(dExp?.dataInicio) || 'Início'} a ${formatarDataISO(dExp?.dataFim) || 'Fim'} | Faturamento: R$ ${(dExp?.totalFaturamento || 0).toFixed(2)} | Despesas: R$ ${(dExp?.totalDespesasGeral || 0).toFixed(2)} | Saldo: R$ ${(dExp?.saldoRealizado || 0).toFixed(2)}`;
            break;

        case 'inventario':
            if (!dadosExportacao.inventario || !dadosExportacao.inventario.itens || dadosExportacao.inventario.itens.length === 0) {
                mostrarNotificacao('Nenhum dado no registro de inventário para exportar!', 'warning');
                return;
            }
            const invPDF = dadosExportacao.inventario;
            const tabelaInvHtml = document.getElementById('inventarioContainer')?.innerHTML || '';
            const fmtMoedaPDF = (valor) => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
            const kpisInvHtml = `
                <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; text-align: center;">
                    <div style="padding: 10px 8px; border: 1px solid #e2e8f0; border-top: 3px solid #2563EB; border-radius: 6px; background: #f8fafc;">
                        <div style="font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: bold;">Total em Estoque (Custo)</div>
                        <div style="font-size: 15px; font-weight: bold; color: #1e3a8a; margin-top: 3px;">${fmtMoedaPDF(invPDF.totalCusto)}</div>
                    </div>
                    <div style="padding: 10px 8px; border: 1px solid #e2e8f0; border-top: 3px solid #10B981; border-radius: 6px; background: #f8fafc;">
                        <div style="font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: bold;">Total em Venda</div>
                        <div style="font-size: 15px; font-weight: bold; color: #047857; margin-top: 3px;">${fmtMoedaPDF(invPDF.totalVenda)}</div>
                    </div>
                    <div style="padding: 10px 8px; border: 1px solid #e2e8f0; border-top: 3px solid #8B5CF6; border-radius: 6px; background: #f8fafc;">
                        <div style="font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: bold;">Lucro Bruto Potencial</div>
                        <div style="font-size: 15px; font-weight: bold; color: #6d28d9; margin-top: 3px;">${fmtMoedaPDF(invPDF.totalLucro)} (${invPDF.margemGeral}%)</div>
                    </div>
                    <div style="padding: 10px 8px; border: 1px solid #e2e8f0; border-top: 3px solid #F59E0B; border-radius: 6px; background: #f8fafc;">
                        <div style="font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: bold;">Quantidade em Estoque</div>
                        <div style="font-size: 15px; font-weight: bold; color: #b45309; margin-top: 3px;">${invPDF.totalQtd.toLocaleString('pt-BR')} un. (${invPDF.itens.length} itens)</div>
                    </div>
                </div>
            `;
            container = {
                innerHTML: `
                    <div>
                        ${kpisInvHtml}
                        ${tabelaInvHtml}
                    </div>
                `
            };
            titulo = 'Registro de Inventário de Estoque';
            subtitulo = `Filtro de Saldo: ${invPDF.filtroSaldoLabel} | Categoria: ${invPDF.filtroCategoria} | Emitido em: ${new Date().toLocaleString('pt-BR')}`;
            break;

        default:
            mostrarNotificacao('Tipo de exportação inválido', 'error');
            return;
    }

    if (!container) {
        mostrarNotificacao('Container não encontrado', 'error');
        return;
    }

    const conteudoHtml = container.innerHTML;
    if (!conteudoHtml ||
        conteudoHtml.includes('Carregando') ||
        conteudoHtml.includes('Nenhum') ||
        conteudoHtml.includes('Erro') ||
        conteudoHtml.trim() === '') {
        mostrarNotificacao('Nenhum dado válido para exportar!', 'warning');
        return;
    }

    const dataHora = new Date().toLocaleString('pt-BR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });

    // Abre nova janela com o conteúdo formatado e aciona impressão nativa
    // O usuário escolhe "Salvar como PDF" no diálogo de impressão do navegador
    const janela = window.open('', '_blank', 'width=900,height=700');

    if (!janela) {
        mostrarNotificacao('Permita popups neste site para exportar PDF!', 'warning');
        return;
    }

    janela.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>${titulo}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 12px;
            color: #333;
            padding: 25px 30px;
            background: #fff;
        }

        /* ── Cabeçalho ── */
        .pdf-header {
            text-align: center;
            border-bottom: 3px solid #eb5e28;
            padding-bottom: 14px;
            margin-bottom: 20px;
        }
        .pdf-header h1 {
            color: #eb5e28;
            font-size: 20px;
            margin-bottom: 4px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .pdf-header p { color: #666; font-size: 11px; margin-top: 3px; }

        /* ── Tabelas ── */
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 10px 0 18px 0;
            font-size: 11px;
        }
        th {
            background-color: #eb5e28;
            color: #fff;
            padding: 8px 10px;
            text-align: left;
            font-weight: bold;
        }
        td {
            padding: 6px 10px;
            border-bottom: 1px solid #e0e0e0;
            vertical-align: middle;
        }
        tr:nth-child(even) td { background-color: #f9f9f9; }
        .total-row td {
            font-weight: bold;
            background-color: #f0f0f0 !important;
            border-top: 2px solid #555;
        }

        /* ── Títulos intermediários ── */
        h4 {
            color: #333;
            font-size: 13px;
            margin: 18px 0 8px 0;
            padding-bottom: 4px;
            border-bottom: 1px solid #ddd;
        }

        /* ── Cards de resumo (flex em vez de grid) ── */
        .card-row {
            display: flex;
            flex-wrap: wrap;
            gap: 12px;
            margin-bottom: 18px;
        }
        .card-row > div {
            flex: 1;
            min-width: 130px;
            padding: 12px;
            border-radius: 6px;
            text-align: center;
        }
        .card-row strong { display: block; font-size: 11px; margin-bottom: 4px; }
        .card-row .valor { font-size: 18px; font-weight: bold; }

        /* ── Rodapé ── */
        .pdf-footer {
            text-align: center;
            margin-top: 28px;
            border-top: 1px solid #ddd;
            padding-top: 10px;
            color: #aaa;
            font-size: 10px;
        }

        /* ── Impressão ── */
        @media print {
            body { padding: 10px 15px; }
            .no-print { display: none !important; }
            table { page-break-inside: auto; }
            tr { page-break-inside: avoid; }
        }
    </style>
</head>
<body>

    <!-- Botão imprimir (some na impressão) -->
    <div class="no-print" style="text-align:right; margin-bottom:16px;">
        <button onclick="window.print()"
            style="background:#eb5e28; color:#fff; border:none; padding:8px 20px;
                   border-radius:6px; font-size:13px; cursor:pointer;">
            Imprimir / Salvar PDF
        </button>
        <button onclick="window.close()"
            style="background:#888; color:#fff; border:none; padding:8px 14px;
                   border-radius:6px; font-size:13px; cursor:pointer; margin-left:8px;">
            Fechar
        </button>
    </div>

    <div class="pdf-header">
        <h1>${titulo}</h1>
        <p>${subtitulo}</p>
        <p>Gerado em: ${dataHora} &nbsp;|&nbsp; Sistema de Estoque</p>
    </div>

    <div id="conteudo">
        ${conteudoHtml}
    </div>

    <div class="pdf-footer">
        Documento gerado automaticamente pelo Sistema de Estoque
    </div>

    <script>
        // Substitui divs com display:grid por flex para garantir renderização na impressão
        document.querySelectorAll('#conteudo [style*="display: grid"]').forEach(el => {
            el.style.display = 'flex';
            el.style.flexWrap = 'wrap';
            el.style.gap = '12px';
        });

        // Aguarda render completo antes de abrir o diálogo de impressão
        window.onload = function () {
            setTimeout(function () { window.print(); }, 400);
        };
    </script>

</body>
</html>`);

    janela.document.close();
}

// =====================================================
// UTILITÁRIOS
// =====================================================

Date.prototype.getWeek = function() {
    const date = new Date(this);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + 3 - (date.getDay() + 6) % 7);
    const week1 = new Date(date.getFullYear(), 0, 4);
    return 1 + Math.round(((date - week1) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
};

function mostrarNotificacao(mensagem, tipo = 'info') {
    let container = document.querySelector('.notification-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'notification-container';
        container.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 9999;
            max-width: 350px;
        `;
        document.body.appendChild(container);
    }
    
    const cores = {
        success: '#28a745',
        error: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8'
    };
    
    const notificacao = document.createElement('div');
    notificacao.style.cssText = `
        background: white;
        border-left: 4px solid ${cores[tipo] || cores.info};
        padding: 12px 20px;
        margin-bottom: 10px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        font-size: 14px;
        color: #333;
        animation: slideIn 0.3s ease;
        font-family: Arial, sans-serif;
        display: flex;
        align-items: center;
        gap: 10px;
    `;
    
    const icones = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    
    notificacao.innerHTML = `
        <span style="font-size: 18px;">${icones[tipo] || 'ℹ️'}</span>
        <span>${mensagem}</span>
        <button onclick="this.parentElement.remove()" style="
            background: none; border: none; font-size: 18px;
            cursor: pointer; color: #999; margin-left: auto; padding: 0 5px;">×</button>
    `;
    
    container.appendChild(notificacao);
    
    setTimeout(() => {
        if (notificacao.parentNode) {
            notificacao.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => { if (notificacao.parentNode) notificacao.remove(); }, 300);
        }
    }, 5000);
}

const styleAnimations = document.createElement('style');
styleAnimations.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to   { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to   { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(styleAnimations);

// Exportar funções para uso global
window.abrirAba = abrirAba;
window.carregarMovimentoDiario = carregarMovimentoDiario;
window.verVendaMovimento = verVendaMovimento;
window.abrirComprovanteMovimento = abrirComprovanteMovimento;
window.carregarFaturamento = carregarFaturamento;
window.carregarVendasProduto = carregarVendasProduto;
window.carregarRelatorioLucro = carregarRelatorioLucro;
window.carregarRelatorioDescontos = carregarRelatorioDescontos;
window.carregarRelatorioDespesas = carregarRelatorioDespesas;
window.carregarRegistroInventario = carregarRegistroInventario;
window.aplicarFiltrosInventario = aplicarFiltrosInventario;
window.ordenarInventarioPor = ordenarInventarioPor;
window.limparFiltrosInventario = limparFiltrosInventario;
window.alternarVisaoDesconto = alternarVisaoDesconto;
window.exportarExcel = exportarExcel;
window.exportarPDF = exportarPDF;
