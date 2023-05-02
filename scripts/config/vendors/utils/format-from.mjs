// Adição de método 'oFormatFrom' a 'String.prototype'
Object.defineProperty( String.prototype, 'oFormatFrom', {
  // Formata string para um formato adequado para o tipo Mime passado
  value: function ( mimeType ) {
    // Validação
    if( typeof mimeType != 'string' ) throw new Error( 'The "mimeType" argument must be a string.' );

    // Formata string tendo como premissa que seu tipo Mime é o passado
    switch( mimeType ) {
      // Para textos, retorna a própria string
      case 'text/plain':
        return this;
      // Para JSON, retorna o objeto lhe atinente
      case 'application/json':
        return JSON.parse( this );
      // Para valores não reconhecidos ou suportados, retorna 'false'
      default:
        return false;
    }
  }
} );
