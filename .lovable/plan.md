# Revisão do SGC / TECL para validação de produção

## Objetivo
Preparar o projeto principal para validação, sem publicar, sem criar draft, sem alterar o banco e sem adicionar brasão ou logotipo.

## Alterações previstas

1. **Painel e módulos**
   - Remover todos os números, alertas, ocorrências, fornecedores e disponibilidade fictícios.
   - Exibir estados vazios honestos e identificar cada módulo sem integração como “em implantação / módulo indisponível”.
   - Remover ações inertes e manter somente navegação, tema, efeitos visuais e logout funcionais.

2. **Autenticação e perfil**
   - Preservar o serviço Supabase atualmente configurado e seus usuários.
   - Corrigir tipagem, validação das respostas, restauração/renovação da sessão, erros de rede, logout persistente e preferência “manter conectado”.
   - Manter a área interna condicionada à sessão e ao perfil ativo; não tratar filtros de navegação como autorização de dados.
   - Não criar endpoints privilegiados nem módulos de dados enquanto esquema e RLS não puderem ser validados.

3. **Identidade, textos e acesso**
   - Preservar a paleta institucional atual e substituir o placeholder de brasão por uma marca tipográfica TECL/SGC, sem imagem oficial.
   - Traduzir a página técnica de erro restante e completar metadados específicos da rota inicial.
   - Atualizar README, nome, descrição e versão do projeto para SGC-CINDACTA-III.

4. **Qualidade e verificação**
   - Corrigir o registro da rota inicial e os erros de TypeScript já identificados.
   - Adicionar testes para sessão, perfil/roles, ausência de dados fictícios e comportamento dos módulos indisponíveis.
   - Revisar foco, rótulos acessíveis, contraste, menu móvel, estados de carregamento/erro/vazio e movimento reduzido.
   - Executar lint e testes; acompanhar o build automático e testar no navegador em desktop e celular.

## Limites desta etapa
- A API pública respondeu que a inspeção administrativa do esquema exige credencial privilegiada, que não está disponível. A consulta anônima a `profiles` não expôs registros, mas isso não comprova todas as políticas de usuários autenticados.
- Não serão alterados esquema, RLS, credenciais ou usuários. A validação de login com o gestor existente dependerá de uma sessão autorizada; não serão criadas credenciais de teste.
- Nenhuma publicação será feita.
