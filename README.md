# Ordem 3D — protótipo isométrico Owlbear Rodeo

Protótipo inicial de uma extensão 3D para Owlbear Rodeo. Esta entrega é uma prova de conceito, não a versão final de uma mesa completa.

## O que já existe
- Cena 3D em Three.js com câmera ortográfica isométrica, órbita controlada, zoom e grade.
- Importação local experimental de miniaturas GLB/GLTF para pré-visualização.
- Personagens e entidade de teste feitos com geometria provisória.
- Seleção de entidades e movimentação por WASD/setas.
- Controles experimentais de iluminação, névoa e porta.
- Inicialização do SDK do Owlbear Rodeo.
- Mensagens de sincronização de movimento entre clientes conectados.
- Estrutura visual de iniciativa/combate (ainda demonstrativa).

## O que ainda não está implementado
- Modelos GLB finais, animações de combate e rigging. A importação atual é apenas local e ainda não sincroniza o arquivo para os demais jogadores.
- Salvamento completo e reconciliação robusta do estado multiplayer.
- Permissões seguras de mestre/jogador em cada ação.
- Colisões, caminho válido, grid e medição de movimento.
- Fog of war e iluminação sincronizados com o mapa 2D nativo.
- Fichas, rolagens, dano, condições e regras completas de Ordem Paranormal.
- Testes em salas reais com vários navegadores e dispositivos.

## Requisitos
- Node.js 20.19+ ou 22.12+
- npm

## Executar localmente

```bash
npm install
npm run dev
```

O Vite mostrará um endereço local. Para instalar no Owlbear durante o desenvolvimento, a extensão precisa estar acessível por uma URL HTTPS pública ou por um túnel HTTPS apontando para o servidor local. No perfil do Owlbear, adicione uma extensão usando a URL pública terminada em `/manifest.json`; depois habilite-a na sala.

Para compilar:

```bash
npm run build
```

Publique o conteúdo de `dist/` em hospedagem estática HTTPS. A URL pública de `manifest.json` é a URL de instalação da extensão.

## Direção visual e controles
- Câmera ortográfica com enquadramento isométrico por padrão.
- Arrastar com mouse para orbitar; roda do mouse para zoom.
- WASD ou setas para mover a entidade selecionada.
- Botão de importação para testar miniaturas GLB/GLTF locais.

## Arquitetura prevista
- Three.js: renderização 3D.
- @owlbear-rodeo/sdk: integração com sala, cena, jogadores e mensagens.
- `OBR.broadcast`: eventos efêmeros de movimento e ações em tempo real.
- `OBR.scene.getMetadata/setMetadata`: estado persistente da cena, com versionamento e validação a implementar.
- GLB/GLTF: personagens, criaturas e cenários.

## Atenção
O popover de extensão do Owlbear é uma interface incorporada (iframe). Este protótipo desenha a cena 3D dentro desse popover; ele não substitui o canvas nativo 2D do Owlbear nem transforma toda a plataforma em um motor 3D. O multiplayer usa mensagens de demonstração e precisa de persistência, autoridade do mestre e tratamento de reconexão antes de uso em campanha.
