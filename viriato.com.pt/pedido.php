<?php
/* Recebe o formulário de /marketing-imobiliario: cria o lead em «V — MQLs» no Notion e avisa por email.
   O pedido só falha para o visitante se nem o Notion nem o email o receberem. */
const MQLS = '39ab23ac-ea0f-4679-bf38-af44dbc9789b';

function responde(int $estado, bool $ok): never {
    http_response_code($estado);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['success' => $ok]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') responde(405, false);
$origem = parse_url($_SERVER['HTTP_ORIGIN'] ?? '', PHP_URL_HOST);
if (!in_array($origem, ['viriato.com.pt', 'www.viriato.com.pt'], true)) responde(403, false);

$corpo = json_decode((string) file_get_contents('php://input', false, null, 0, 20000), true);
if (!is_array($corpo)) responde(400, false);
$campo = function (string $k, int $max = 200) use ($corpo): string {
    $v = $corpo[$k] ?? '';
    return is_string($v) ? mb_substr(trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $v)), 0, $max) : '';
};
if ($campo('website') !== '') responde(200, true); // robô

$nome = $campo('nome'); $empresa = $campo('empresa'); $email = $campo('email'); $telefone = $campo('telefone', 60);
if ($nome === '' || $empresa === '' || $campo('rgpd') === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) responde(422, false);

// no máximo 5 pedidos por visitante em 10 minutos
$ip = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? '';
$registo = sys_get_temp_dir() . '/mktimob_' . hash('sha256', $ip);
$antes = array_filter(explode("\n", (string) @file_get_contents($registo)), fn($t) => (int) $t > time() - 600);
if (count($antes) >= 5) responde(429, false);
@file_put_contents($registo, implode("\n", [...$antes, time()]), LOCK_EX);

$linhas = ["Nome: $nome", "Empresa: $empresa", "Email: $email", 'Telefone: ' . ($telefone ?: 'não indicado'), 'Página: viriato.com.pt/marketing-imobiliario'];
foreach (['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid'] as $k) {
    if ($campo($k) !== '') $linhas[] = "$k: " . $campo($k);
}
$texto = implode("\n", $linhas);

$segredo = is_file(__DIR__ . '/segredo.php') ? (array) require __DIR__ . '/segredo.php' : [];

// ---------- Notion ----------
$pagina = '';
if (!empty($segredo['notion_token'])) {
    $c = curl_init('https://api.notion.com/v1/pages');
    curl_setopt_array($c, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $segredo['notion_token'], 'Notion-Version: 2025-09-03', 'Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'parent' => ['type' => 'data_source_id', 'data_source_id' => MQLS],
            'properties' => [
                'Empresa' => ['title' => [['text' => ['content' => $empresa]]]],
                'Canal' => ['select' => ['name' => 'Formulário do site']],
                'Estado' => ['status' => ['name' => 'Por contactar']],
                'Notas' => ['rich_text' => [['text' => ['content' => mb_substr($texto, 0, 1900)]]]],
            ],
        ]),
    ]);
    $r = curl_exec($c);
    $estado = curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    if ($estado === 200) $pagina = json_decode((string) $r, true)['url'] ?? 'criado';
    else error_log("marketing-imobiliario: Notion respondeu $estado " . substr((string) $r, 0, 300));
}

// ---------- email, pelo mesmo serviço do formulário do site (CodeIgniter) ----------
$enviado = false;
try {
    $raiz = dirname(__DIR__) . '/';
    // as mesmas constantes do index.php do site
    define('BASEURL', 'https://viriato.com.pt');
    define('BASEAPI', BASEURL . '/api');
    define('FULLACCESS', false);
    define('FCPATH', $raiz);
    chdir($raiz);
    require $raiz . 'cgi-bin/app/Config/Paths.php';
    $paths = new Config\Paths();
    if (!defined('ENVIRONMENT')) define('ENVIRONMENT', 'production');
    require rtrim($paths->systemDirectory, '\\/ ') . '/bootstrap.php';
    require_once SYSTEMPATH . 'Config/DotEnv.php';
    (new CodeIgniter\Config\DotEnv(ROOTPATH))->load();
    $m = Config\Services::email();
    $m->clear();
    $m->setMailType('text');
    if (empty($segredo['para'])) throw new RuntimeException('falta «para» em segredo.php');
    // pedidos de teste (email @example.com) avisam só o primeiro destinatário
    $m->setTo(str_ends_with($email, '@example.com') ? [((array) $segredo['para'])[0]] : $segredo['para']);
    $m->setReplyTo($email, $nome);
    $m->setSubject("Novo lead do site: $empresa");
    $m->setMessage($texto . "\n\n" . ($pagina ? "Notion: $pagina" : 'Atenção: este lead não entrou no Notion. Adicionar à mão em V — MQLs.'));
    $enviado = $m->send(false);
    if (!$enviado) error_log('marketing-imobiliario: o email não foi enviado');
} catch (Throwable $e) {
    error_log('marketing-imobiliario: ' . $e->getMessage());
}

responde($pagina || $enviado ? 200 : 500, $pagina || $enviado);
