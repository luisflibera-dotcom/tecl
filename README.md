# SGC-CINDACTA-III

Sistema de Gestão da Climatização da Seção de Sistemas de Climatização (**TECL**) do **CINDACTA III**.

A interface está em português do Brasil e utiliza a identidade visual institucional definida para o projeto, sem brasão ou logotipo oficial. A versão atual da interface é **0.2.0**.

## Situação funcional

- O acesso público ao site leva ao portal de identificação.
- A área interna exige sessão válida e perfil ativo.
- O painel não apresenta indicadores, alertas ou ocorrências fictícias.
- Os módulos operacionais estão identificados como **em implantação / módulo indisponível** até que suas estruturas de dados e integrações sejam validadas.
- As funções disponíveis são autenticação, restauração e renovação de sessão, preferência de permanência, leitura do perfil ativo, navegação informativa, tema, redução de efeitos e logout.

## Autenticação e autorização

O projeto preserva o serviço Supabase externo já configurado. Não há provisionamento de outro backend, criação de usuários ou alteração de credenciais, tabelas, políticas ou dados.

A configuração pública pode ser sobrescrita por:

```sh
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Chaves privilegiadas não devem usar o prefixo `VITE_` nem ser incluídas no código ou no repositório.

A sessão é validada no serviço de autenticação e o perfil ativo é lido de `profiles`. Falhas transitórias de rede durante a revalidação não apagam a sessão local. A opção **Manter conectado** seleciona armazenamento persistente; sem ela, a sessão fica limitada à aba.

Os filtros e a visibilidade da interface não são considerados uma barreira de autorização. Nenhum módulo de dados foi conectado sem validação de esquema e RLS. Futuras operações de dados devem aplicar autorização no serviço e políticas adequadas no banco, além dos controles da interface.

### Limitação da revisão de banco

A chave pública permite consultar a configuração do serviço de autenticação, mas a API recusou a inspeção administrativa do esquema por exigir credencial privilegiada. Uma consulta anônima a `profiles` respondeu sem expor registros. **Isso não comprova a revisão de todas as políticas RLS nem das permissões para usuários autenticados.** Não foi feita tentativa de contornar essa restrição.

## Desenvolvimento

Requisitos: Bun e navegador atualizado.

```sh
bun install
bun run dev
```

Verificações disponíveis:

```sh
bun run lint
bun run test
bun run build
```

O projeto usa TanStack Start, React, Tailwind CSS e Vitest. A publicação deve ocorrer somente após validação funcional pelo responsável e autorização expressa.
