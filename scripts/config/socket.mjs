// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const socket = {};

/// Propriedades iniciais
defineProperties: {
  // Servidor WebSocket
  socket.server = null;

  // Objeto para informações relativas a namespace do jogo
  socket.game = {};

  // Inicia configurações do servidor WebSocket
  socket.init = function () {
    // Vincula servidor WebSocket ao servidor de Https
    this.server = new m.SocketServer( m.app.servers.https );

    // Cria namespace para o jogo
    let gameNamespace = this.game.namespace = this.server.of( '/game' );

    // Notifica usuários no jogo sobre desligamento manual do servidor
    process.addListener( 'SIGINT', () => socket.game.namespace.emit( 'shut-down', 'manual' ) );

    // Notifica usuários no jogo sobre desligamento do servidor devido a um erro
    for( let eventName of [ 'uncaughtException', 'unhandledRejection' ] )
      process.addListener( eventName, () => socket.game.namespace.emit( 'shut-down', 'error' ) );

    // Configura socket que se conectar a namespace do jogo
    gameNamespace.addListener( 'connection', configGameSocket );

    // Funções

    /// Configura socket que se conectar a namespace do jogo
    function configGameSocket( gameSocket ) {
      // Identificadores
      var synchronizeSocketsEvents = [
            'progress-flow', 'progress-combat-break-overtime'
          ],
          progressMatchEvents = [
            'control-flow-progress', 'progress-action', 'cancel-action', 'progress-combat-break-body', 'cancel-combat-break', 'progress-free-attack-break',
            'progress-fate-break', 'concede-match'
          ];

      // Cria objeto para registro de dados de partidas pelo socket
      gameSocket.data.matches = {};

      // Adiciona evento para vincular a socket dados diversos
      gameSocket.addListener( 'set-data', socket.setData );

      // Adiciona evento para lógica de espera por partida
      gameSocket.addListener( 'enter-matchmaking', socket.game.enterMatchmaking );

      // Adiciona evento para propagar uma ação para o outro jogador de uma partida
      gameSocket.addListener( 'propagate-action', socket.game.propagateAction );

      // Adiciona eventos para sincronização de sockets em uma partida
      for( let eventName of synchronizeSocketsEvents )
        gameSocket.addListener( eventName, config => socket.game.synchronizeSockets.call( gameSocket, eventName, config ) );

      // Adiciona eventos diversos para progressão da partida
      for( let eventName of progressMatchEvents )
        gameSocket.addListener( eventName, config => socket.game.progressMatch.call( gameSocket, eventName, config ) );

      // Adiciona evento para retirar socket de uma partida
      gameSocket.addListener( 'leave-match', socket.game.leaveMatch );

      // Adiciona evento para forçar encerramento de eventuais partidas em que o socket, enquanto um jogador, tiver se desconectado
      gameSocket.addListener( 'disconnect', socket.game.forceMatchEnd );
    }
  }

  // Acionado via evento para vincular a um socket dados diversos
  socket.setData = function ( dataObject = {}, callback ) {
    // Vinculação de dados
    Object.oSetProperties( this.data, dataObject );

    // Indicação de que dados foram vinculados com sucesso
    callback( true );
  }

  // Atribuição de propriedades de 'game'
  let game = socket.game;

  /// Namespace do jogo
  game.namespace = null;

  /// Acionado via evento para iniciar espera por criação de partida
  game.enterMatchmaking = async function () {
    // Identificadores
    var { name: userName, ranking: userRanking } = this.data.user,
        matchmakingSockets = await game.namespace.to( 'matchmaking' ).fetchSockets(),
        matchSockets = await game.namespace.to( 'match' ).fetchSockets(),
        targetUsers = matchmakingSockets.concat( matchSockets ).map( socket => socket.data.user.name );

    // Não executa função caso usuário não tenha nome ou ele seja um usuário de sessão
    if( !userName || userName == m.user.gobalName ) return this.emit( 'notify-user', 'invalid-user' );

    // Não executa função caso usuário já esteja buscando uma partida, ou esteja em uma
    if( targetUsers.includes( userName ) ) return this.emit( 'notify-user', 'only-1-match-at-a-time' );

    // Cria jogador a representar o usuário
    m.ranking.addPlayer( userName, userRanking );

    // Inseri usuário na sala de criação de partidas
    this.join( 'matchmaking' );

    // Tenta encontrar um oponente
    game.searchForOpponent.call( this );
  }

  /// Procura por um oponente para uma partida
  game.searchForOpponent = async function ( fairnessDeviation = .1 ) {
    // Apenas executa função caso usuário ainda esteja procurando uma partida
    if( !this.rooms.has( 'matchmaking' ) ) return false;

    // Validação
    if( m.app.isInDevelopment ) m.assert( fairnessDeviation >= 0 && fairnessDeviation <= .5 );

    // Identificadores
    var userPlayer = m.ranking.players[ this.data.user.name ],
        userMatches = this.data.user.matches,
        userFullMatches = Math.max( userMatches.total - userMatches.unfinished, 0 ),
        userWinScore = userMatches.wins - userMatches.losses,
        matchmakingSockets = await game.namespace.to( 'matchmaking' ).fetchSockets(),
        [ minWinOdds, maxWinOdds ] = [ .5 - fairnessDeviation, .5 + fairnessDeviation ],
        suitableOpponents = [];

    // Itera por sockets de jogadores buscando uma partida
    for( let socket of matchmakingSockets ) {
      // Filtra socket atinente à execução desta função
      if( socket == this ) continue;

      // Captura oponente
      let opponentPlayer = m.ranking.players[ socket.data.user.name ];

      // Captura chances estimadas de o jogador vencer o oponente alvo
      let outcomeOdds = userPlayer.predict( opponentPlayer );

      // Filtra chances de vitória ou de derrota além da margem desejada
      if( minWinOdds > outcomeOdds || maxWinOdds < outcomeOdds ) continue;

      // Aferi pontuação de adequabilidade
      rateSuitabilityScore: {
        // Identificadores
        let suitabilityScore = 100,
            minScore = 50 - fairnessDeviation * 100,
            opponentMatches = socket.data.user.matches,
            opponentFullMatches = Math.max( opponentMatches.total - opponentMatches.unfinished, 0 ),
            opponentWinScore = opponentMatches.wins - opponentMatches.losses,
            minMatches = Math.min( userFullMatches, opponentFullMatches ),
            matchesModifier =
              minMatches > 1000 ? 0 : minMatches > 500 ? .05 : minMatches > 250 ? .1 : minMatches > 100 ? .5 : minMatches > 50 ? 1 : minMatches > 25 ? 2 :
              minMatches > 10 ? 4 : minMatches > 5 ? 6 : 8;

        // Desconta da pontuação de adequabilidade diferença da relação entre vitórias e derrotas dos jogadores
        suitabilityScore -= Math.abs( userWinScore - opponentWinScore );

        // Desconta da pontuação de adequabilidade diferença de partidas entre jogadores, multiplicada por seu modificador
        suitabilityScore -= Math.abs( userFullMatches - opponentFullMatches ) * matchesModifier;

        // Ajusta pontuação de adequabilidade para que ela seja de no mínimo zero
        suitabilityScore = Math.max( suitabilityScore, 0 );

        // Caso pontuação de adequabilidade seja menor que o mínimo definido, desconsidera oponente alvo
        if( minScore > suitabilityScore ) continue;

        // Adiciona oponente alvo no arranjo de oponentes adequados
        suitableOpponents.push( { player: opponentPlayer, score: suitabilityScore, socket: socket } );
      }
    }

    // Ordena arranjo de oponentes adequados em ordem decrescente de pontuação de adequabilidade
    suitableOpponents.sort( ( a, b ) => b.score - a.score );

    // Identificadores para escolha do oponente dentre os adequados
    let bestOpponent = suitableOpponents[ 0 ],
        bestOpponents = [];

    // Itera por até os 5 melhores oponentes
    for( let i = 0; i < 5 && i < suitableOpponents.length; i++ ) {
      // Identificadores
      let currentOpponent = suitableOpponents[ i ];

      // Caso pontuação de adequabilidade do oponente alvo seja menor que a do melhor oponente por mais de 5 pontos, encerra iteração
      if( currentOpponent.score + 5 < bestOpponent.score ) break;

      // Adiciona oponente alvo no arranjo de melhores oponentes
      bestOpponents.push( currentOpponent );
    }

    // Para enquanto existirem oponentes válidos dentre os melhores
    while( bestOpponents.length ) {
      // Identificadores
      let chosenOpponent = bestOpponents.splice( Math.floor( Math.random() * bestOpponents.length ), 1 ).pop();

      // Caso usuário não esteja mais buscando uma partida, aborta escolha do oponente
      if( !this.rooms.has( 'matchmaking' ) ) return false;

      // Caso oponente não esteja mais buscando uma partida, desconsidera-o
      if( !chosenOpponent.socket.rooms.has( 'matchmaking' ) ) continue;

      // Retira oponente e usuário da sala de criação de partidas
      for( let socket of [ this, chosenOpponent.socket ] ) socket.leave( 'matchmaking' );

      // Executa criação da partida
      return game.createMatch( [ this, chosenOpponent.socket ] );
    }

    // Programa operação para ser executada novamente em 30 segundos
    setTimeout( game.searchForOpponent.bind( this, Math.min( Number( ( fairnessDeviation + .05 ).toFixed( 2 ) ), .5 ) ), 30 * 1000 );

    // Indica que não foi encontrado nenhum oponente adequado
    return false;
  }

  /// Gera uma nova partida entre os sockets passados
  game.createMatch = async function ( sockets ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( Array.isArray( sockets ) && sockets.length == 2 );
      m.assert( sockets.every( socket => !socket.rooms.has( 'match' ) ) );
    }

    // Identificadores
    var playersData = [],
        usersData = [];

    // Itera por sockets
    for( let socket of sockets ) {
      // Inseri socket alvo na sala de partidas
      socket.join( 'match' );

      // Inseri dados de usuário do socket alvo no arranjo de dados dos jogadores da partida
      playersData.push( socket.data.user );
    }

    // Gera partida, e captura seu nome
    let matchName = await m.match.create( playersData );

    // Reitera por sockets
    for( let socket of sockets ) {
      // Adiciona socket alvo a uma sala cujo nome é igual ao nome da partida
      socket.join( matchName );

      // Adiciona a socket propriedade com o nome da partida
      socket.data.matches[ matchName ] = {};

      // Inicia propriedade a capturar paridade atribuída ao jogador da partida
      socket.data.matches[ matchName ].playerParity = '';

      // Captura dados do usuário relativo ao socket
      usersData.push( await m.user.getFromJson( socket.data.user.name ) );
    }

    // Emite evento sobre criação da partida
    game.namespace.to( matchName ).emit( 'match-created', matchName, usersData );
  }

  /// Propaga uma ação para outros usuários em uma partida
  game.propagateAction = function ( config = {} ) {
    // Identificadores
    var { matchName, flowChain, actionObject } = config;

    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( this.rooms.has( matchName ) );
      m.assert( flowChain && typeof flowChain == 'string' );
      m.assert( actionObject.constructor == Object );
    }

    // Emite evento para execução da ação por outros sockets na mesma sala de partidas
    this.to( matchName ).emit( 'execute-action', { flowChain: flowChain, actionObject: actionObject } );
  }

  /// Sincroniza sockets em uma partida
  game.synchronizeSockets = async function ( eventName, config = {} ) {
    // Identificadores pré-validação
    var { matchName, data = {} } = config;

    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( this.rooms.has( matchName ) );
      m.assert( eventName && typeof eventName == 'string' );
    }

    // Identificadores pós-validação
    var socketsInRoom = await game.namespace.to( matchName ).fetchSockets(),
        temporaryData = game[ matchName ] ??= {};

    // Indica que socket atual está atualizado
    this.data.matches[ matchName ].isUpdated = true;

    // Salva dados passados em objeto temporário relativo a esta partida
    Object.assign( temporaryData, data );

    // Caso algum socket na partida ainda não esteja atualizado, encerra função
    if( socketsInRoom.some( socket => !socket.data.matches[ matchName ].isUpdated ) ) return;

    // Desatualiza todos os sockets na partida
    for( let socket of socketsInRoom ) socket.data.matches[ matchName ].isUpdated = false;

    // Emite evento para indicar sincronização dos sockets
    game.namespace.to( matchName ).emit( eventName, { data: temporaryData } );

    // Remove propriedade temporária para armazenamento de dados
    delete game[ matchName ];
  }

  /// Propaga progressão da partida
  game.progressMatch = function ( eventName, config = {} ) {
    // Identificadores
    var { matchName, data = {} } = config;

    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( this.rooms.has( matchName ) );
      m.assert( eventName && typeof eventName == 'string' );
    }

    // Emite evento pertinente para progressão da partida
    this.to( matchName ).emit( eventName, { data: data } );
  }

  /// Retira socket da partida atual
  game.leaveMatch = function ( matchName ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( this.rooms.has( matchName ) );

    // Retira socket alvo da sala geral de partidas
    this.leave( 'match' );

    // Retira socket alvo da sala da partida passada em particular
    this.leave( matchName );

    // Remove de socket propriedade com o nome da partida passada
    delete this.data.matches[ matchName ];
  }

  /// Força encerramento de eventuais partidas em que o socket, enquanto um jogador, tiver se desconectado
  game.forceMatchEnd = function ( reason ) {
    // Itera por eventuais partidas do socket
    for( let matchName in this.data.matches ) {
      // Identificadores
      let { playerParity } = this.data.matches[ matchName ];

      // Caso socket tenha sido um jogador da partida alvo, emite evento para seu fim
      if( playerParity ) game.namespace.to( matchName ).emit( 'abort-match', { data: { playerParity: playerParity } } );

      // Remove de socket propriedade sobre partida alvo
      delete this.data.matches[ matchName ];
    }
  }
}
