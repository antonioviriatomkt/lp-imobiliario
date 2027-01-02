<?php
/* Visita V-SHOW® do Varandas do Moinho servida pelo endereço da própria página, para o
   pop-up do telemóvel a desenhar em ecrã inteiro. Só lê deste endereço, mais nenhum. */
const ORIGEM = 'https://panopliaurbana.vshow.pt/varandasdomoinho/T3plus/';

$p = (string) ($_GET['p'] ?? '');
if ($p === '') $p = 'index.htm';
$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if (!in_array($metodo, ['GET', 'HEAD'], true)) { http_response_code(405); exit; }
if (!preg_match('~^[A-Za-z0-9_\-./]{1,300}$~', $p) || str_contains($p, '..') || $p[0] === '/') { http_response_code(404); exit; }

$pedido = ['User-Agent: viriato-visita'];
if (isset($_SERVER['HTTP_RANGE']) && preg_match('~^bytes=[0-9,\-]+$~', $_SERVER['HTTP_RANGE'])) $pedido[] = 'Range: ' . $_SERVER['HTTP_RANGE'];

while (ob_get_level()) ob_end_clean();
$estado = 0;
$c = curl_init(ORIGEM . $p);
curl_setopt_array($c, [
    CURLOPT_HTTPHEADER => $pedido,
    CURLOPT_NOBODY => $metodo === 'HEAD',
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_TIMEOUT => 120,
    CURLOPT_HEADERFUNCTION => function ($c, $linha) use (&$estado) {
        if (preg_match('~^HTTP/\S+ (\d{3})~', $linha, $m)) {
            $estado = (int) $m[1];
            http_response_code($estado);
            header(in_array($estado, [200, 206], true) ? 'Cache-Control: public, max-age=604800' : 'Cache-Control: no-store');
            header('X-Robots-Tag: noindex');
        } elseif (preg_match('~^(content-type|content-length|content-range|accept-ranges|last-modified):~i', $linha)) {
            header(trim($linha));
        }
        return strlen($linha);
    },
    CURLOPT_WRITEFUNCTION => function ($c, $dados) { echo $dados; flush(); return strlen($dados); },
]);
if (!curl_exec($c) && $estado === 0) http_response_code(502);
