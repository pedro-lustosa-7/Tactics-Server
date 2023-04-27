// Módulos
import * as http2 from 'node:http2';

// Adição de método 'oAppendHeader' a 'Http2ServerResponse.prototype'
Object.defineProperty( http2.Http2ServerResponse.prototype, 'oAppendHeader', {
  // Adiciona um novo cabeçalho à resposta de Http sem sobrescrever eventuais cabeçalhos já existentes com o mesmo nome
  value: function ( headerName, headerValue ) {
    // Caso cabeçalho alvo ainda não exista, adiciona-o
    if( !this.hasHeader( headerName ) ) return this.setHeader( headerName, headerValue );

    // Captura valor atual de cabeçalho alvo
    let currentHeaderValue = this.getHeader( headerName );

    // Caso valor atual do cabeçalho não esteja em um arranjo, coloca-o em um
    if( !Array.isArray( currentHeaderValue ) ) currentHeaderValue = Array.of( currentHeaderValue );

    // Adiciona novo valor ao cabeçalho alvo
    return this.setHeader( headerName, [ headerValue, ...currentHeaderValue ] );
  }
} );
