// js/comprovante-venda.js
// Módulo compartilhado de geração, visualização e reimpressão de Comprovante de Venda (Aion ERP)

(function(root) {
    'use strict';

    function escapeHtmlComprovante(str) {
        if (str === null || str === undefined) return '';
        if (typeof window !== 'undefined' && window.Security && typeof window.Security.sanitizeHtml === 'function') {
            return window.Security.sanitizeHtml(str);
        }
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function formatarDataComprovante(data) {
        if (!data) return '-';
        const soData = String(data).substring(0, 10);
        const partes = soData.split('-');
        if (partes.length !== 3) return String(data);
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }

    function formatarMoedaComprovante(valor) {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(Number(valor) || 0);
    }

    function resolverConfigLojaComprovante({ dbConfig = null, configLojaCache = null, sessionConfigLoja = null } = {}) {
        const temDados = (obj) => Boolean(obj && typeof obj === 'object' && Object.keys(obj).length > 0);
        if (temDados(dbConfig)) {
            return {
                ...(temDados(sessionConfigLoja) ? sessionConfigLoja : {}),
                ...(temDados(configLojaCache) ? configLojaCache : {}),
                ...dbConfig
            };
        }
        if (temDados(configLojaCache)) {
            return {
                ...(temDados(sessionConfigLoja) ? sessionConfigLoja : {}),
                ...configLojaCache
            };
        }
        return temDados(sessionConfigLoja) ? { ...sessionConfigLoja } : {};
    }

    function renderizarTermosComprovanteHtml(loja) {
        const termoGarantia = typeof loja?.termo_garantia === 'string' ? loja.termo_garantia.trim() : '';
        const termoTroca = typeof loja?.termo_troca === 'string' ? loja.termo_troca.trim() : '';

        if (!termoGarantia && !termoTroca) {
            return '';
        }

        const blocos = [];
        if (termoGarantia) {
            blocos.push(`
                        <p style="margin:4px 0;font-weight:bold;text-align:center;">GARANTIA DOS PRODUTOS</p>
                        <div style="white-space: pre-wrap; margin-top: 4px;">${escapeHtmlComprovante(termoGarantia)}</div>`);
        }
        if (termoTroca) {
            blocos.push(`
                        <p style="margin:4px 0;font-weight:bold;text-align:center;">POLÍTICA DE TROCAS</p>
                        <div style="white-space: pre-wrap; text-align: justify; margin-top: 4px;">${escapeHtmlComprovante(termoTroca)}</div>`);
        }

        return `
                    <!-- TERMOS DE GARANTIA E TROCAS -->
                    <div style="border-top:1px solid #000;padding-top:10px;font-size:13px;line-height:1.4;text-align:left;">
                        ${blocos.join('\n                        <br>')}
                    </div>`;
    }

    function buildComprovanteVendaHtml({
        venda,
        itens = [],
        cliente = {},
        loja = {},
        usuarioAtual = {},
        contaReceber = null,
        vendaId = null,
        formatarData = formatarDataComprovante,
        formatarMoeda = formatarMoedaComprovante
    } = {}) {
        const isDevolucao = Number(venda?.total) < 0;
        const originalSubtotal = (itens || []).reduce((s, i) => s + (Math.abs(i.quantidade) * (i.valor_unitario || 0)), 0);
        const descontoProdutos = (itens || []).reduce((s, i) => s + ((Math.abs(i.quantidade) * (i.valor_unitario || 0)) - Math.abs(i.subtotal || 0)), 0);
        const descontoVenda = venda?.desconto || 0;
        const total = venda?.total || 0;
        const cancelada = venda?.cancelado;
        const horaVenda = new Date().toLocaleTimeString('pt-BR');
        const isFiado = (venda?.forma_pagamento === 'A Pagar (F)') || !!contaReceber;
        const idExibicao = venda?.id || vendaId;

        return `
                <div id="comprovante" style="padding:15px 5px;font-family:'Courier New',monospace;max-width:400px;margin:0 auto;font-size:16px;line-height:1.3;color:#000;box-sizing:border-box;font-weight:bold;">

                    <!-- CABEÇALHO -->
                    <div style="text-align:center;line-height:1.4;">
                        <h2 style="margin:0;font-size:19px;font-weight:bold;text-transform:uppercase;">${escapeHtmlComprovante(loja.nome_fantasia || loja.nome || usuarioAtual?.loja_nome || 'Aion ERP')}</h2>
                        <div style="margin:4px 0;font-size:15px;font-weight:bold;letter-spacing:-1px;">====================================</div>
                        ${(loja.endereco) ? `<p style="margin:2px 0;font-size:15px;">${escapeHtmlComprovante(loja.endereco)}${loja.numero ? ', ' + escapeHtmlComprovante(loja.numero) : ''}</p>` : ''}
                        ${(loja.telefone) ? `<p style="margin:2px 0;font-size:15px;">Telefone: ${escapeHtmlComprovante(loja.telefone)}</p>` : ''}
                        ${(loja.cnpj) ? `<p style="margin:2px 0;font-size:15px;">CNPJ: ${escapeHtmlComprovante(loja.cnpj)}</p>` : ''}
                        <div style="margin:4px 0;font-size:15px;font-weight:bold;letter-spacing:-1px;">====================================</div>
                    </div>

                    <!-- DADOS DO PEDIDO -->
                    <div style="font-size:15px;line-height:1.4;margin-bottom:8px;">
                        <p style="margin:2px 0;">Data: ${formatarData(venda?.data || new Date())} - ${escapeHtmlComprovante(venda?.hora || horaVenda)}</p>
                        <h3 style="margin:2px 0;font-size:17px;font-weight:bold;color:${isDevolucao ? '#b45309' : '#000'};">${isDevolucao ? `🔄 ESTORNO / DEVOLUÇÃO #${idExibicao}` : `PEDIDO NÚMERO: ${idExibicao}`}</h3>
                        <p style="margin:2px 0;">Operador: ${escapeHtmlComprovante(venda?.usuarios?.nome || usuarioAtual?.nome || 'Aion ERP')}</p>
                        ${venda?.observacao ? `
                            <p style="margin:4px 0;font-size:14px;color:${isDevolucao ? '#b45309' : '#000'};">
                                <strong>Obs:</strong> ${escapeHtmlComprovante(venda.observacao)}
                            </p>` : ''}
                        ${cancelada ? `
                            <p style="color:#dc2626;margin-top:6px;font-size:15px;font-weight:bold;">
                                ⚠️ VENDA CANCELADA<br>
                                Motivo: ${escapeHtmlComprovante(venda.motivo_cancelamento || 'Não informado')}
                            </p>` : ''}
                        <div style="margin:4px 0;font-size:15px;font-weight:bold;letter-spacing:-1px;">====================================</div>
                    </div>

                    <!-- DADOS DO CLIENTE -->
                    <div style="font-size:15px;line-height:1.4;margin-bottom:8px;">
                        <p style="margin:2px 0;">Cliente: ${escapeHtmlComprovante(venda?.cliente_nome || cliente?.nome || 'Consumidor Final (Sem identificação)')}</p>
                        ${(venda?.cliente_cpf || cliente?.cpf_cnpj) ? `<p style="margin:2px 0;">CPF/CNPJ: ${escapeHtmlComprovante(venda?.cliente_cpf || cliente?.cpf_cnpj)}</p>` : ''}
                        <div style="margin:4px 0;font-size:15px;font-weight:bold;letter-spacing:-1px;">====================================</div>
                    </div>

                    <!-- ITENS -->
                    <div style="margin-bottom:12px;">
                        <div style="font-weight:bold;margin-bottom:6px;font-size:15px;">${isDevolucao ? 'ITENS DEVOLVIDOS:' : 'ITENS:'}</div>
                        <div style="display:flex;justify-content:space-between;font-weight:bold;font-size:15px;margin-bottom:2px;">
                            <span style="width:30%;text-align:left;">Cod.</span>
                            <span style="width:40%;text-align:center;">Qtd.</span>
                            <span style="width:30%;text-align:right;">Total</span>
                        </div>
                        <div style="margin:4px 0;font-size:15px;font-weight:bold;letter-spacing:-1px;">====================================</div>

                        ${(itens || []).map(item => {
                            const descItem = (Math.abs(item.quantidade) * (item.valor_unitario || 0)) - Math.abs(item.subtotal || 0);
                            const isManualOuMesa = item.produtos?.codigo === 'REST-MESA' || item.codigo === 'REST-MESA' || item.codigo === 'MANUAL';
                            const nomeItem = (isManualOuMesa && (item.serial || item.nome))
                                ? (item.serial || item.nome)
                                : (item.produtos?.nome || item.nome || item.serial || 'Produto');
                            const codigoItem = isManualOuMesa ? (item.produtos?.codigo || 'SERV') : (item.produtos?.codigo || item.produto_id);
                            const numSerieImei = item.numero_serie || (!isManualOuMesa ? item.serial : null) || item.imei;

                            return `
                            <div style="margin-bottom:12px;font-size:15px;line-height:1.3;">
                                <div style="display:flex;justify-content:space-between;">
                                    <span style="width:30%;text-align:left;">${escapeHtmlComprovante(codigoItem)}</span>
                                    <span style="width:40%;text-align:center;">${Math.abs(item.quantidade)} x ${formatarMoeda(item.valor_unitario)}</span>
                                    <span style="width:30%;text-align:right;">${isDevolucao ? '-' : ''}R$ ${parseFloat(Math.abs(item.subtotal || 0)).toFixed(2)}</span>
                                </div>
                                <div style="text-transform:uppercase;font-weight:bold;margin-top:2px;">
                                    ${escapeHtmlComprovante(nomeItem)}
                                </div>
                                ${descItem > 0 ? `
                                <div style="font-size:13px;color:#dc2626;margin-top:2px;">
                                    Desconto no produto: - ${formatarMoeda(descItem)}${item.origem_desconto ? ` (${escapeHtmlComprovante(item.origem_desconto)})` : ''}
                                </div>` : ''}
                                ${numSerieImei ? `
                                <div style="font-size:13px;margin-top:2px;">
                                    IMEI / n° Série: ${escapeHtmlComprovante(numSerieImei)}
                                </div>` : ''}
                            </div>`;
                        }).join('')}
                        <div style="margin:4px 0;font-size:15px;font-weight:bold;letter-spacing:-1px;">====================================</div>
                    </div>

                    <!-- PAGAMENTO / VALORES -->
                    <div style="font-size:15px;line-height:1.4;margin-bottom:12px;">
                        <div style="text-align:center;font-weight:bold;margin-bottom:6px;">${isDevolucao ? 'VALORES DO ESTORNO' : 'PAGAMENTO'}</div>

                        <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
                            <span>Subtotal</span>
                            <span>${formatarMoeda(originalSubtotal)}</span>
                        </div>
                        ${descontoProdutos > 0 ? `
                        <div style="display:flex;justify-content:space-between;margin-bottom:2px;color:#dc2626;">
                            <span>(-) Desc. Prod.</span>
                            <span>- ${formatarMoeda(descontoProdutos)}</span>
                        </div>
                        ` : ''}
                        ${descontoVenda > 0 ? `
                        <div style="display:flex;justify-content:space-between;margin-bottom:2px;color:#dc2626;">
                            <span>(-) Desc. Venda</span>
                            <span>- ${formatarMoeda(descontoVenda)}</span>
                        </div>
                        ` : ''}

                        <div style="border-top:1px solid #000;margin:6px 0;"></div>
                        <div style="display:flex;justify-content:space-between;font-weight:bold;font-size:17px;margin-bottom:6px;color:${isDevolucao ? '#dc2626' : '#000'};">
                            <span>${isDevolucao ? 'VALOR ESTORNADO:' : 'TOTAL:'}</span>
                            <span>${isDevolucao ? `- ${formatarMoeda(Math.abs(total))}` : formatarMoeda(total)}</span>
                        </div>
                        <div style="border-top:1px solid #000;margin:6px 0;"></div>

                        <p style="margin:2px 0;">${isDevolucao ? 'Forma de estorno' : 'Forma de pagamento'}: ${escapeHtmlComprovante(venda?.forma_pagamento || '-')}</p>
                        <p style="margin:2px 0;">Valor Líquido: ${isDevolucao ? `- ${formatarMoeda(Math.abs(total))}` : formatarMoeda(total)}</p>

                        ${isFiado ? `
                        <div style="margin-top:14px;border:2px dashed #b45309;background:#fffbeb;padding:12px 10px;border-radius:4px;font-size:13px;line-height:1.4;">
                            <div style="text-align:center;font-weight:bold;font-size:14px;color:#92400e;margin-bottom:8px;text-transform:uppercase;">
                                📋 DOCUMENTO AUXILIAR DE VENDA (DAV)<br><span style="font-size:11px;">CONTAS A RECEBER / FIADO</span>
                            </div>
                            <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
                                <span>Documento DAV:</span>
                                <strong>${escapeHtmlComprovante(contaReceber?.numero_documento || ('DAV-' + String(idExibicao).padStart(6, '0')))}</strong>
                            </div>
                            <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
                                <span>Situação:</span>
                                <strong style="color:${contaReceber?.status === 'pago' ? '#16a34a' : (contaReceber?.valor_pago > 0 ? '#2563eb' : '#dc2626')};">
                                    ${contaReceber?.status === 'pago' ? 'QUITADO' : (contaReceber?.valor_pago > 0 ? 'AVER NA CONTA' : 'EM ABERTO')}
                                </strong>
                            </div>
                            <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
                                <span>Valor Original:</span>
                                <span>${formatarMoeda(contaReceber?.valor_original || total)}</span>
                            </div>
                            <div style="display:flex;justify-content:space-between;margin-bottom:3px;color:#16a34a;">
                                <span>(-) Entrada / Pago no Ato:</span>
                                <span>- ${formatarMoeda(contaReceber?.valor_pago || 0)}</span>
                            </div>
                            <div style="border-top:1px dashed #b45309;margin:6px 0;"></div>
                            <div style="display:flex;justify-content:space-between;font-weight:bold;font-size:15px;color:#dc2626;">
                                <span>SALDO RESTANTE:</span>
                                <span>${formatarMoeda(contaReceber ? contaReceber.saldo_devedor : (total - (contaReceber?.valor_pago || 0)))}</span>
                            </div>
                            ${contaReceber?.data_vencimento ? `
                            <div style="display:flex;justify-content:space-between;margin-top:4px;font-size:12px;color:#374151;">
                                <span>Vencimento Acordado:</span>
                                <strong>${formatarData(contaReceber.data_vencimento)}</strong>
                            </div>` : ''}
                            ${contaReceber?.observacao ? `
                            <div style="margin-top:4px;font-size:11px;color:#6b7280;">
                                Obs: ${escapeHtmlComprovante(contaReceber.observacao)}
                            </div>` : ''}

                            <div style="margin-top:14px;padding-top:8px;border-top:1px dashed #b45309;font-size:11px;color:#1f2937;text-align:justify;line-height:1.3;">
                                <strong>CONFISSÃO DE DÍVIDA:</strong> Reconheço(emos) a exatidão desta compra a prazo ("A Pagar F") e assumo(imos) a responsabilidade integral pelo pagamento do saldo devedor acima demonstrado.
                            </div>
                            <div style="text-align:center;margin-top:28px;">
                                <div style="border-bottom:1px solid #000;width:85%;margin:0 auto 4px auto;"></div>
                                <div style="font-size:11px;font-weight:bold;text-transform:uppercase;">
                                    ${escapeHtmlComprovante(venda?.cliente_nome || cliente?.nome || 'Assinatura do Cliente / Responsável')}
                                </div>
                                ${(venda?.cliente_cpf || cliente?.cpf_cnpj) ? `<div style="font-size:10px;color:#4b5563;">CPF/CNPJ: ${escapeHtmlComprovante(venda?.cliente_cpf || cliente?.cpf_cnpj)}</div>` : ''}
                            </div>
                        </div>` : ''}
                    </div>

                    ${renderizarTermosComprovanteHtml(loja)}

                </div>`;
    }

    async function carregarDetalhesVenda(supabaseClient, vendaId, configLojaCache = null) {
        let venda = null;
        try {
            const res = await supabaseClient
                .from('saidas')
                .select('*, clientes(nome,telefone,email,endereco,numero,cidade,estado,cpf_cnpj), usuarios!usuario_id(nome)')
                .eq('id', vendaId)
                .single();
            venda = res?.data;
        } catch (e) {
            console.warn('Busca de venda com relações falhou, tentando fallback simples...', e);
        }

        if (!venda) {
            const res = await supabaseClient
                .from('saidas')
                .select('*')
                .eq('id', vendaId)
                .single();
            venda = res?.data || {};
        }

        if (venda && venda.cliente_id && (!venda.clientes || !venda.clientes.nome)) {
            try {
                const { data: c } = await supabaseClient
                    .from('clientes')
                    .select('nome,telefone,email,endereco,numero,cidade,estado,cpf_cnpj')
                    .eq('id', venda.cliente_id)
                    .single();
                if (c) venda.clientes = c;
            } catch (e) {}
        }

        if (venda && venda.usuario_id && (!venda.usuarios || !venda.usuarios.nome)) {
            try {
                const { data: u } = await supabaseClient
                    .from('usuarios')
                    .select('nome')
                    .eq('id', venda.usuario_id)
                    .single();
                if (u) venda.usuarios = u;
            } catch (e) {}
        }

        let itens = [];
        try {
            const resItens = await supabaseClient
                .from('saida_itens')
                .select('*, produtos(id,nome,codigo,categoria,marca,modelo)')
                .eq('saida_id', vendaId);
            itens = resItens?.data || [];
        } catch (e) {}

        if (!itens || itens.length === 0) {
            try {
                const resItensSimples = await supabaseClient
                    .from('saida_itens')
                    .select('*')
                    .eq('saida_id', vendaId);
                itens = resItensSimples?.data || [];
            } catch (e) {}
        }

        for (const item of (itens || [])) {
            if (item.produto_id && (!item.produtos || !item.produtos.nome)) {
                try {
                    const { data: prod } = await supabaseClient
                        .from('produtos')
                        .select('id,nome,codigo,categoria,marca,modelo')
                        .eq('id', item.produto_id)
                        .single();
                    if (prod) item.produtos = prod;
                } catch (e) {}
            }
            if (item.serial_id) {
                try {
                    const { data: s } = await supabaseClient
                        .from('produtos_seriais')
                        .select('numero_serie, imei')
                        .eq('id', item.serial_id)
                        .single();
                    if (s) { item.numero_serie = s.numero_serie; item.imei = s.imei; }
                } catch (e) {}
            }
        }

        let usuarioAtual = {};
        try {
            if (typeof sessionStorage !== 'undefined') {
                const uSession = JSON.parse(sessionStorage.getItem('usuario'));
                if (uSession) usuarioAtual = uSession;
            }
        } catch (e) {}

        let dbConfigLoja = null;
        const targetLojaId = venda?.loja_id || usuarioAtual?.loja_id;
        try {
            let cfgQuery = supabaseClient.from('config_loja').select('*');
            if (targetLojaId) {
                cfgQuery = cfgQuery.eq('loja_id', targetLojaId);
            }
            const { data: cfgData } = await cfgQuery.maybeSingle();
            if (cfgData) {
                dbConfigLoja = cfgData;
                if (usuarioAtual && (!venda?.loja_id || String(venda.loja_id) === String(usuarioAtual.loja_id))) {
                    usuarioAtual.config_loja = { ...(usuarioAtual.config_loja || {}), ...cfgData };
                    try {
                        sessionStorage.setItem('usuario', JSON.stringify(usuarioAtual));
                    } catch (e) {}
                }
            }
        } catch (e) {
            console.warn('Erro ao atualizar config_loja para o comprovante:', e);
        }

        let contaReceber = null;
        try {
            const resCR = await supabaseClient
                .from('contas_receber')
                .select('*')
                .eq('saida_id', vendaId)
                .maybeSingle();
            contaReceber = resCR?.data || null;
        } catch (e) {
            console.warn('Erro ao carregar conta a receber para comprovante:', e);
        }

        const loja = resolverConfigLojaComprovante({
            dbConfig: dbConfigLoja,
            configLojaCache,
            sessionConfigLoja: usuarioAtual?.config_loja
        });

        return {
            venda,
            itens,
            cliente: venda?.clientes || {},
            loja,
            usuarioAtual,
            contaReceber,
            dbConfigLoja
        };
    }

    function imprimirHtmlComprovante(conteudo) {
        if (!conteudo) return;
        const janela = window.open('', '_blank');
        if (!janela) {
            if (typeof mostrarNotificacao === 'function') {
                mostrarNotificacao('Pop-up bloqueado! Permita pop-ups para imprimir o comprovante.', 'warning');
            }
            return;
        }
        janela.document.write(`
            <html><head><title>Comprovante de Venda</title>
            <style>
                @page { margin: 0; size: auto; }
                body {
                    font-family: 'Courier New', Courier, monospace;
                    margin: 0;
                    padding: 4mm;
                    width: 100%;
                    max-width: 72mm;
                    margin: 0 auto;
                    font-size: 16px;
                    line-height: 1.3;
                    box-sizing: border-box;
                    background: #fff;
                    color: #000;
                    font-weight: bold;
                }
                @media print {
                    html, body {
                        width: 72mm;
                        margin: 0;
                        padding: 2mm 2mm 5mm 2mm;
                    }
                    button { display: none; }
                }
            </style>
            </head><body>${conteudo}
            <script>window.print();setTimeout(()=>window.close(),500);<\/script>
            </body></html>`);
        janela.document.close();
    }

    function salvarPdfComprovante(conteudo) {
        if (!conteudo) return;
        const janela = window.open('', '_blank', 'width=900,height=700');
        if (!janela) {
            if (typeof mostrarNotificacao === 'function') {
                mostrarNotificacao('Pop-up bloqueado! Permita pop-ups para salvar o PDF.', 'warning');
            }
            return;
        }
        janela.document.write(`
            <html><head><title>Comprovante de Venda</title>
            <style>
                @page { margin: 0; size: auto; }
                body {
                    font-family: 'Courier New', Courier, monospace;
                    margin: 0;
                    padding: 4mm;
                    width: 100%;
                    max-width: 72mm;
                    margin: 0 auto;
                    font-size: 16px;
                    line-height: 1.3;
                    box-sizing: border-box;
                    background: #fff;
                    color: #000;
                    font-weight: bold;
                }
                @media print {
                    html, body {
                        width: 72mm;
                        margin: 0;
                        padding: 2mm 2mm 5mm 2mm;
                    }
                    .no-print { display: none; }
                }
                .no-print {
                    text-align: right;
                    margin-bottom: 12px;
                    border-bottom: 1px solid #ccc;
                    padding-bottom: 8px;
                }
                .btn-print-pdf {
                    background: #eb5e28;
                    color: #fff;
                    border: none;
                    padding: 8px 16px;
                    border-radius: 6px;
                    cursor: pointer;
                    font-weight: bold;
                }
                .btn-close-pdf {
                    background: #888;
                    color: #fff;
                    border: none;
                    padding: 8px 12px;
                    border-radius: 6px;
                    cursor: pointer;
                    margin-left: 6px;
                    font-weight: bold;
                }
            </style>
            </head><body>
            <div class="no-print">
                <button class="btn-print-pdf" onclick="window.print()">🖨️ Imprimir / Salvar PDF</button>
                <button class="btn-close-pdf" onclick="window.close()">Fechar</button>
            </div>
            ${conteudo}
            <script>window.onload=function(){setTimeout(()=>window.print(),300);};<\/script>
            </body></html>`);
        janela.document.close();
    }

    function ensureModalComprovante() {
        if (typeof document === 'undefined') return null;

        let modal = document.getElementById('modalComprovante');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'modalComprovante';
            modal.className = 'modal';
            modal.innerHTML = `
                <div class="modal-content" style="max-width:800px;">
                    <div class="modal-header">
                        <h2>📄 Comprovante de Venda</h2>
                        <span class="close-comprovante" style="cursor:pointer;">&times;</span>
                    </div>
                    <div class="modal-body" id="comprovanteBody"></div>
                    <div class="modal-footer">
                        <button type="button" class="btn-primary" id="btnImprimir">🖨️ Imprimir</button>
                        <button type="button" class="btn-success" id="btnSalvarPDF">📄 Salvar PDF</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        if (!modal.dataset.aionBound) {
            modal.dataset.aionBound = '1';

            modal.querySelectorAll('.close-comprovante').forEach(btn => {
                btn.addEventListener('click', () => {
                    modal.style.display = 'none';
                });
            });

            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.style.display = 'none';
                }
            });

            const btnImprimir = modal.querySelector('#btnImprimir');
            if (btnImprimir) {
                btnImprimir.addEventListener('click', () => {
                    const conteudo = document.getElementById('comprovante')?.innerHTML;
                    imprimirHtmlComprovante(conteudo);
                });
            }

            const btnSalvarPDF = modal.querySelector('#btnSalvarPDF');
            if (btnSalvarPDF) {
                btnSalvarPDF.addEventListener('click', () => {
                    const el = document.getElementById('comprovante');
                    if (el) salvarPdfComprovante(el.innerHTML);
                });
            }
        }

        return modal;
    }

    async function abrirComprovanteVenda({ supabaseClient, vendaId, configLojaCache = null, onConfigSynced = null } = {}) {
        const detalhes = await carregarDetalhesVenda(supabaseClient, vendaId, configLojaCache);
        if (detalhes.dbConfigLoja && typeof onConfigSynced === 'function') {
            onConfigSynced(detalhes.dbConfigLoja);
        }

        const modal = ensureModalComprovante();
        const bodyEl = document.getElementById('comprovanteBody');
        if (bodyEl) {
            bodyEl.innerHTML = buildComprovanteVendaHtml({
                ...detalhes,
                vendaId
            });
        }
        if (modal) {
            modal.style.display = 'flex';
        }
        return detalhes;
    }

    const ComprovanteCore = {
        escapeHtmlComprovante,
        formatarDataComprovante,
        formatarMoedaComprovante,
        resolverConfigLojaComprovante,
        renderizarTermosComprovanteHtml,
        buildComprovanteVendaHtml,
        carregarDetalhesVenda,
        imprimirHtmlComprovante,
        salvarPdfComprovante,
        ensureModalComprovante,
        abrirComprovanteVenda
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = ComprovanteCore;
    }

    if (typeof window !== 'undefined') {
        root.AionComprovanteVenda = ComprovanteCore;
    }
})(typeof window !== 'undefined' ? window : globalThis);
