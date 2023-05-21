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
        var userName = this.data.user.name,
            matchmakingSockets = await gameNamespace.to( 'matchmaking' ).fetchSockets(),
            matchSockets = await gameNamespace.to( 'match' ).fetchSockets(),
            targetSockets = matchmakingSockets.concat( matchSockets );

        // Não executa função caso usuário não tenha nome ou ele seja um usuário de sessão
        if( !userName || userName == m.user.gobalName ) return this.emit( 'notify-user', 'invalid-user' );

        // Não executa função caso usuário já esteja buscando uma partida, ou esteja em uma
        if( targetSockets.includes( this ) ) return this.emit( 'notify-user', 'only-1-match-at-a-time' );

        // Inseri usuário na sala de criação de partidas
        this.join( 'matchmaking' );
      }
    }
  }
}
