// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const match = {};

/// Propriedades iniciais
defineProperties: {
  // Contador de partidas
  match.count = 0;

  // Objeto para registro de partidas
  match.logs = {};

  // Inicia configurações para gerenciar partidas
  match.init = async function () {
    // Identificadores
    var { matchesDir } = m.uri,
        matchFiles = await m.fileSystem.readdir( matchesDir );

    // Define valor do contador de partidas como igual ao maior valor no nome de partidas, ou a zero, caso não haja partidas no diretório
    this.count = matchFiles.map( file => Number( file.replace( /\D/g, '' ) ) ).sort( ( a, b ) => b - a )[ 0 ] || 0;

    // Limpa periodicamente entradas de registro de partidas antigas
    setInterval( this.logs.clearEntries.bind( this.logs ), 1000 * 60 * 60 );
  }

  // Gera nova partida
  match.create = async function ( playersData ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( Array.isArray( playersData ) && playersData.length == 2 );
      m.assert( playersData.every( playerData => playerData.constructor == Object ) );
      m.assert( playersData.every( playerData => [ 'name', 'ranking' ].every( key => playerData[ key ] ) ) );
    }

    // Identificadores
    var matchName = `match-${ ++this.count }`,
        { matchesDir } = m.uri,
        matchFile = matchesDir + `/${ matchName }.json`,
        matchData = {
          name: matchName,
          created: ( new Date() ).toISOString(),
          players: playersData.map( playerData => Object.fromEntries( [ 'name', 'ranking' ].map( key => [ key, playerData[ key ] ] ) ) ),
          stats: {
            isFinished: false,
            winner: ''
          }
        };

    // Cria arquivo da partida
    await m.fileSystem.writeFile( matchFile, JSON.stringify( matchData ) );

    // Cria entrada de registros da partida
    this.logs.create( matchName );

    // Retorna nome da partida
    return matchName;
  }

  // Adiciona mistura para gerenciamento de arquivos
  Object.assign( match, m.jsonFileManager.call( match, m.uri.matchesDir ) );

  // Atribuição de propriedades de 'logs'
  let matchLogs = match.logs;

  /// Tempo desde a criação de uma partida após o que seu objeto de registro é removido
  matchLogs.cleaningTime = 1000 * 60 * 60 * 6;

  /// Objeto para entradas de registro
  matchLogs.entries = {};

  /// Cria uma nova entrada de registros da partida passada
  matchLogs.create = function ( matchName ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( matchName && typeof matchName == 'string' );
      m.assert( !( matchName in this.entries ) );
    }

    // Cria entrada de registro igual ao nome da partida alvo
    this.entries[ matchName ] = {};
  }

  /// Adiciona uma nova ação ao registro da partida passada
  matchLogs.addAction = function ( matchName, flowChain, actionObject ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( matchName in this.entries );
      m.assert( flowChain && typeof flowChain == 'string' );
      m.assert( actionObject.constructor == Object );
    }

    // Identificadores
    var targetMatch = this.entries[ matchName ],
        formerActions = flowChain.split( '.' ).concat( [ 'actions' ] ).reduce( ( accumulator, current ) => accumulator?.[ current ], targetMatch ) ?? [];

    // Adiciona nova ação às ações registradas da partida
    Object.oSetProperties( targetMatch, { [ flowChain + '.actions' ]: [ ...formerActions, actionObject ] } );
  }

  /// Limpa entradas de partidas antigas
  matchLogs.clearEntries = async function () {
    // Identificadores
    var { matchesDir, matchLogsDir } = m.uri;

    // Itera por entradas de registro de partidas
    for( let entry in this.entries ) {
      // Identificadores
      let matchFileStats = null;

      // Tenta capturar estatísticas de arquivo sobre a entrada alvo
      try {
        // Captura das estatísticas
        matchFileStats = await m.fileSystem.stat( `${ matchesDir }/${ entry }.json` );
      }

      // Caso arquivo sobre a entrada alvo não exista, filtra entrada
      catch( error ) {
        continue;
      }

      // Filtra arquivos cuja data de criação ainda esteja abaixo do tempo mínimo para a limpeza da entrada
      if( Date.now() - matchFileStats.birthtimeMs < this.cleaningTime ) continue;

      // Cria ou atualiza arquivo de registro de partidas com entrada alvo
      await m.fileSystem.writeFile( `${ matchLogsDir }/${ entry }.json`, JSON.stringify( this.entries[ entry ] ) );

      // Remove objeto da entrada alvo
      delete this.entries[ entry ];
    }
  }

  /// Adiciona mistura para gerenciamento de arquivos
  Object.assign( matchLogs, m.jsonFileManager.call( matchLogs, m.uri.matchLogsDir ) );
}
