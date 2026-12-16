# Lista de Tarefas

Aplicação web para organizar tarefas e subtarefas, com login de usuários e dados salvos em banco de dados.

## Funcionalidades

- Cadastro, login e logout
- Criação e exclusão de tarefas
- Criação, edição, conclusão e exclusão de subtarefas
- Prazos, com aviso de subtarefas atrasadas ou que vencem hoje
- Barra de progresso em cada tarefa
- Busca por nome da tarefa ou da subtarefa
- Ordenação por nome, prazo, vencidas ou recentes
- Filtro de tarefas pendentes ou concluídas

  Demonstração online

Deixei uma versão do site aberta apenas com HTML, CSS e JavaScript, caso queira acessar mais facilmente.

Acesse:  https://pedrohv850.github.io/Lista-de-tarefa/

Nessa versão não há login, cadastro nem banco de dados: as tarefas ficam salvas apenas no seu navegador. Para testar o projeto completo, com PHP e MySQL, siga o passo a passo em Como rodar o projeto.

## Tecnologias utilizadas

- **HTML5**: estrutura das páginas
- **CSS3**: estilo e layout responsivo
- **JavaScript**: interações da lista de tarefas
- **PHP** (com PDO): autenticação e comunicação com o banco
- **MySQL / MariaDB**: armazenamento dos dados
- **XAMPP** (Apache e MySQL): servidor local

## Como rodar o projeto

### Pré-requisito

Ter o [XAMPP](https://www.apachefriends.org/) instalado.

### Passo a passo

1. Baixe este repositório (**Code → Download ZIP**) ou clone com `git clone`.
2. Coloque os arquivos em `C:\xampp\htdocs\lista-de-tarefa`, direto dentro dessa pasta.
3. Abra o XAMPP Control Panel e clique em **Start** no **Apache** e no **MySQL**.
4. Acesse `http://localhost/phpmyadmin`, vá em **Importar**, escolha o arquivo `banco.sql` e execute. O banco `lista_tarefas` é criado automaticamente.
5. Acesse `http://localhost/lista-de-tarefa/index.php`.
6. Clique em **Cadastre-se**, crie sua conta e faça login.

O usuário de exemplo do `banco.sql` não serve para entrar, pois a senha dele é apenas um texto ilustrativo.

### Problemas comuns

- **A porta 80 está ocupada:** em `C:\xampp\apache\conf\httpd.conf`, troque `Listen 80` por `Listen 8080`, reinicie o Apache e use `http://localhost:8080` nos endereços acima.
- **Erro 404:** confira se o nome da pasta é igual ao usado no endereço.
- **O MySQL tem usuário ou senha diferentes:** ajuste o arquivo `conexao.php`. O padrão é `root`, sem senha.

Abra o projeto pelo `index.php`. O `index.html` sozinho não exige login nem salva no banco de dados.

## Uso de Inteligência Artificial

Este projeto foi desenvolvido com a ajuda de Inteligência Artificial, usada como apoio na construção do código.
