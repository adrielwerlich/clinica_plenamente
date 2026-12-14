# Teste das regras do Firestore (emulador)

Testa `../../firestore.rules` — as regras **completas** do projeto `general-backend-ac34e`, que atende este site e o
Yoga Mente Quântica — no emulador local. Não toca nos dados reais.

Precisa de Java 11+ no PATH (ex.: Temurin JRE 21) e Node 20+.

```
cd scripts/firestore-rules-test
npm install
npm test
```

Cobre leitura pública, o que o visitante anônimo pode e não pode fazer (curtir e comentar nos blogs dos dois sites, o ping do jogo) e cada
ação dos painéis admin dos dois sites. Ao mudar uma regra, acrescente o caso aqui, rode o teste e só então cole o arquivo
`firestore.rules` **inteiro** no Console (publicar substitui o texto todo).
