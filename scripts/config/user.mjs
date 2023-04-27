// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const user = {};

/// Propriedades iniciais
defineProperties: {
  // Atualiza data de acesso do arquivo do usuário passado, ou o cria caso ele não exista
  user.touch = async function ( userName, request ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( userName && typeof userName == 'string' );
      m.assert( !request || request instanceof m.http2.Http2ServerRequest );
    }

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`;

    // Modifica arquivo do usuário alvo, quando já existente
    try {
      // Identificadores
      let fileStats = await m.fileSystem.stat( userFile ),
          modifiedDate = fileStats.mtime,
          accessDate = new Date();

      // Realiza alteração da data de acesso do arquivo do usuário
      await m.fileSystem.utimes( userFile, accessDate, modifiedDate );
    }
    // Para caso arquivo do usuário ainda não exista
    catch( error ) {
      // Cria arquivo do usuário
      await user.create( userName, request );
    }

    // Retorna nome do usuário
    return userName;
  }

  // Gera novo usuário
  user.create = async function ( userName, request ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( userName && typeof userName == 'string' );
      m.assert( !request || request instanceof m.http2.Http2ServerRequest );
    }

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`,
        userData = {
          name: userName,
          language: m.language.setDefault( request )
        };

    // Cria arquivo do usuário
    await m.fileSystem.writeFile( userFile, JSON.stringify( userData ) );

    // Retorna nome do usuário
    return userName;
  }

  // Retorna dados do usuário passado
  user.get = async function ( userName ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( userName && typeof userName == 'string' );

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`,
        userData = await m.fileSystem.readFile( userFile, 'utf8' );

    // Retorna dados do usuário em um objeto literal
    return JSON.parse( userData );
  }

  // Adiciona novos dados ao arquivo do usuário passado
  user.set = async function ( userName, dataObject ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( userName && typeof userName == 'string' );
      m.assert( dataObject?.constructor == Object );
    }

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`,
        userData = await this.get( userName );

    // Atribui propriedades passadas a dados do usuário
    Object.oSetProperties( userData, dataObject );

    // Inseri no arquivo do usuário seus dados atualizados
    await m.fileSystem.writeFile( userFile, JSON.stringify( userData ) );

    // Retorna dados atualizados do usuário
    return userData;
  }
}
