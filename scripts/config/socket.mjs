// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const socket = {};

/// Propriedades iniciais
defineProperties: {
  // Servidor WebSocket
  socket.server = null;

  // Inicia configurações do servidor WebSocket
  socket.init = function () {
    // Vincula servidor WebSocket ao servidor de Https
    this.server = new m.SocketServer( m.app.servers.https );

    // Cria namespace para o jogo
    let gameNamespace = this.server.game = this.server.of( '/game' );

    // Configura socket que se conecta a namespace do jogo
    gameNamespace.addListener( 'connection', configGameSocket );

    // Funções

    /// Configura socket que se conecta a namespace do jogo
    function configGameSocket( socket ) {
      // Adiciona evento para vincular a socket dados diversos
      socket.addListener( 'set-data', setData );

      // Adiciona evento para lógica de espera por partida
      socket.addListener( 'enter-matchmaking', enterMatchmaking );

      // Funções

      /// Vincula a socket dados diversos
      function setData( dataObject = {} ) {
        Object.oSetProperties( this.data, dataObject );
      }

      /// Inicia espera por criação de partida
      async function enterMatchmaking() {
        // Identificadores
        var { name: userName, ranking: userRanking } = this.data.user,
            matchmakingSockets = await gameNamespace.to( 'matchmaking' ).fetchSockets(),
            matchSockets = await gameNamespace.to( 'match' ).fetchSockets(),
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
        searchForOpponent.call( this );
      }

      // Procura por um oponente
      async function searchForOpponent( fairnessDeviation = .1 ) {
        // Validação
        if( m.app.isInDevelopment ) m.assert( fairnessDeviation >= 0 && fairnessDeviation <= .5 );

        // Identificadores
        var userPlayer = m.ranking.players[ this.data.user.name ],
            userMatches = this.data.user.matches,
            userFullMatches = Math.max( userMatches.total - userMatches.unfinished, 0 ),
            userWinScore = userMatches.wins - userMatches.losses,
            matchmakingSockets = await gameNamespace.to( 'matchmaking' ).fetchSockets(),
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
            suitableOpponents.push( { player: opponentPlayer, score: suitabilityScore } );
          }
        }

        // Caso não tenha sido encontrado nenhum oponente adequado, encerra função
        if( !suitableOpponents.length ) return false;

        // Ordena arranjo de oponentes adequados em ordem decrescente de pontuação de adequabilidade
        suitableOpponents.sort( ( a, b ) => b.score - a.score );

        // Identificadores para escolha do oponente dentre os adequados
        let bestOpponent = suitableOpponents[ 0 ],
            bestOpponets = [];

        // Itera por até os 5 melhores oponentes
        for( let i = 0; i < 5 && i < suitableOpponents.length; i++ ) {
          // Identificadores
          let currentOpponent = suitableOpponents[ i ];

          // Caso pontuação de adequabilidade do oponente alvo seja menor que a do melhor oponente por 10 pontos ou mais, encerra iteração
          if( currentOpponent.score + 10 <= bestOpponent.score ) break;

          // Adiciona oponente alvo no arranjo de melhores oponentes
          bestOpponets.push( currentOpponent );
        }
      }
    }
  }
}
