const test = require('node:test');
const assert = require('node:assert');
const {
    escapeHtmlComprovante,
    resolverConfigLojaComprovante,
    renderizarTermosComprovanteHtml
} = require('../js/saidas');

test('Comprovante de Venda - Termos de Garantia e Política de Trocas por Loja', async (t) => {
    await t.test('Não deve exibir texto fixo da Original Eletrônicos quando termos estiverem vazios ou nulos', () => {
        const htmlVazio = renderizarTermosComprovanteHtml({
            nome_fantasia: 'MarceloMotos',
            termo_garantia: '',
            termo_troca: null
        });
        assert.strictEqual(htmlVazio, '');
        assert.strictEqual(htmlVazio.includes('SANSUNG'), false);
        assert.strictEqual(htmlVazio.includes('XIONI'), false);
        assert.strictEqual(htmlVazio.includes('7 dias úteis'), false);
        assert.strictEqual(htmlVazio.includes('INSATISFAÇÃO'), false);

        const htmlEspacos = renderizarTermosComprovanteHtml({
            termo_garantia: '   \n  ',
            termo_troca: '   '
        });
        assert.strictEqual(htmlEspacos, '');
    });

    await t.test('Deve renderizar apenas os termos configurados em Empresa > Dados da Empresa', () => {
        const html = renderizarTermosComprovanteHtml({
            nome_fantasia: 'MarceloMotos',
            termo_garantia: 'Garantia de 90 dias para peças.',
            termo_troca: 'Troca somente com nota e embalagem original.'
        });

        assert.ok(html.includes('GARANTIA DOS PRODUTOS'));
        assert.ok(html.includes('Garantia de 90 dias para peças.'));
        assert.ok(html.includes('POLÍTICA DE TROCAS'));
        assert.ok(html.includes('Troca somente com nota e embalagem original.'));
        assert.strictEqual(html.includes('SANSUNG'), false);
        assert.strictEqual(html.includes('XIONI'), false);
    });

    await t.test('Deve renderizar apenas Política de Trocas quando apenas termo_troca estiver configurado', () => {
        const html = renderizarTermosComprovanteHtml({
            termo_garantia: '',
            termo_troca: 'Prazo de 7 dias para troca na loja.'
        });

        assert.strictEqual(html.includes('GARANTIA DOS PRODUTOS'), false);
        assert.ok(html.includes('POLÍTICA DE TROCAS'));
        assert.ok(html.includes('Prazo de 7 dias para troca na loja.'));
        assert.strictEqual(html.includes('SANSUNG'), false);
    });

    await t.test('Deve renderizar apenas Garantia quando apenas termo_garantia estiver configurado', () => {
        const html = renderizarTermosComprovanteHtml({
            termo_garantia: 'Garantia de motor 6 meses.',
            termo_troca: null
        });

        assert.ok(html.includes('GARANTIA DOS PRODUTOS'));
        assert.ok(html.includes('Garantia de motor 6 meses.'));
        assert.strictEqual(html.includes('POLÍTICA DE TROCAS'), false);
        assert.strictEqual(html.includes('7 dias úteis'), false);
    });

    await t.test('Deve escapar HTML malicioso nos termos da loja', () => {
        const html = renderizarTermosComprovanteHtml({
            termo_garantia: '<script>alert(1)</script>Garantia 30d',
            termo_troca: '<img src=x onerror=alert(2)>Sem troca'
        });

        assert.strictEqual(html.includes('<script>'), false);
        assert.strictEqual(html.includes('<img'), false);
        assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;Garantia 30d'));
        assert.ok(html.includes('&lt;img src=x onerror=alert(2)&gt;Sem troca'));
    });

    await t.test('resolverConfigLojaComprovante prioriza dados frescos do banco e não perde sessão quando cache está vazio ({})', () => {
        // Caso 1: cache vazio ({}) não deve esconder sessionConfigLoja quando banco falhar
        const resFallbackSessao = resolverConfigLojaComprovante({
            dbConfig: null,
            configLojaCache: {},
            sessionConfigLoja: {
                nome_fantasia: 'MarceloMotos',
                termo_garantia: 'Obrigado pela preferencia!',
                termo_troca: 'Troca apenas com lacre'
            }
        });
        assert.strictEqual(resFallbackSessao.nome_fantasia, 'MarceloMotos');
        assert.strictEqual(resFallbackSessao.termo_garantia, 'Obrigado pela preferencia!');

        // Caso 2: dados do banco atualizados (mesmo com campo limpo para "") sobrescrevem cache/sessão antigos
        const resBancoAutoritativo = resolverConfigLojaComprovante({
            dbConfig: {
                nome_fantasia: 'MarceloMotos',
                termo_garantia: 'Nova garantia MarceloMotos',
                termo_troca: ''
            },
            configLojaCache: {
                termo_garantia: 'Garantia antiga',
                termo_troca: 'Troca antiga'
            },
            sessionConfigLoja: {
                termo_garantia: 'Garantia login',
                termo_troca: 'Troca login'
            }
        });
        assert.strictEqual(resBancoAutoritativo.termo_garantia, 'Nova garantia MarceloMotos');
        assert.strictEqual(resBancoAutoritativo.termo_troca, '');
    });

    await t.test('escapeHtmlComprovante lida com valores nulos e indefinidos', () => {
        assert.strictEqual(escapeHtmlComprovante(null), '');
        assert.strictEqual(escapeHtmlComprovante(undefined), '');
    });
});
