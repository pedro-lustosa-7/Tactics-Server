// Módulos
import * as fileSystem from 'node:fs';
import * as path from 'node:path';

// Concatena módulos de um arquivo para outro
export function mergeModules( config = {} ) {
  // Identificadores
  var { inputFile, outputFile, leadingText, tailingText, isToMinify } = config,
      outputFileContent = '',
      filesArray = [];

  // Ajusta endereço do arquivo com módulos a serem concatenados
  inputFile ??= '/home/pedro/Projetos/Web/tactics/game/scripts/modules.js';

  // Ajusta endereço do arquivo com módulos concatenados a ser gerado
  outputFile ??= '/home/pedro/Projetos/Web/tactics/game/scripts/tactics-game-release.js';

  // Define texto a encabeçar arquivo de output
  leadingText ??= '\'use strict\';\n';

  // Define texto a acaudatar arquivo de output
  tailingText ??= '\napp.init();';

  // Determina se arquivo de output deve ser minificado
  isToMinify ??= true;

  // Lança um erro caso arquivo de input ou output não tenham sido especificados
  if( !inputFile || !outputFile ) throw new Error( `Both the input file ("${ inputFile }") and the output file ("${ outputFile }") must not be falsy.` );

  // Se existente, adiciona ao conteúdo do arquivo de output o texto a o encabeçar
  outputFileContent += leadingText ? ( leadingText + ( isToMinify ? '' : "\n\n" ) ) : '';

  // Gera arranjo com linhas do arquivo de input
  let inputLines = fileSystem.readFileSync( inputFile, 'utf-8' ).split( /\r?\n/ ).filter( line => line.trim() );

  // Itera por linhas do arquivo lido
  for( let line of inputLines ) {
    // Filtra tudo que não começar com 'import' ou 'export'
    if( [ 'import', 'export' ].every( value => !line.startsWith( value ) ) ) continue;

    // Captura tipo de aspas usada para delimitar caminho até módulo alvo
    let fileQuote = [ "'", '"' ].find( quote => line.includes( quote ) );

    // Lança erro caso tipo de aspas não tenha sido encontrado
    if( !fileQuote ) throw new Error( `Couldn't identify the quote type of the path in line ${ $line } from the input file.` );

    // Captura endereço do arquivo referido na linha alvo
    let filePath = line.match( new RegExp( fileQuote + '.*?' + fileQuote ) )[ 0 ].slice( 1, -1 ),
        currentFile = path.join( path.dirname( inputFile ), filePath );

    // Filtra arquivos que já tenham sido lidos
    if( filesArray.includes( currentFile ) ) continue;

    // Captura conteúdo do arquivo do módulo
    let currentFileContent = fileSystem.readFileSync( currentFile, 'utf-8' );

    // Remove do conteúdo do arquivo informações sobre módulos
    for( let pattern of [ /\/\/\s*Módulos\s*$/gmis, /^\s*import\s+.*?\n$/gms, /\bm\.(?=[a-zA-Z_])/g, /^\s*export\s+?/gm ] )
      currentFileContent = currentFileContent.replace( pattern, '' );

    // Para caso conteúdo deva ser minificado
    if( isToMinify ) {
      // Remove do conteúdo do arquivo comentários
      currentFileContent = currentFileContent.replace( /(?<!\S)\/\/.*$/gm, '' ).replace( /\/\*.*?\*\//gs, '' );

      // Remove do conteúdo do arquivo espaços a o entremearem e linhas vazias
      currentFileContent = currentFileContent.replace( /^\s+/gm, '' ).replace( /\s+$/gm, '' );

      // Compacta espaços a meiarem conteúdo do arquivo
      currentFileContent = currentFileContent.replace(/ +/g, ' ');
    }

    // Adiciona conteúdo do arquivo do módulo no conteúdo do output
    outputFileContent += currentFileContent + ( isToMinify ? '' : '\n' );

    // Adiciona arquivo atual ao arranjo de arquivos lidos
    filesArray.push( currentFile );
  }

  // Se existente, adiciona ao conteúdo do arquivo de output o texto a o acaudatar
  outputFileContent += tailingText ? ( tailingText + ( isToMinify ? '' : "\n" ) ) : '';

  // Inseri conteúdo de output no arquivo de output
  fileSystem.writeFileSync( outputFile, outputFileContent );
}
