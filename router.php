<?php
// Used by start-online.bat: blocks direct access to the database files.
if (preg_match('#/data|\.(sqlite|sql)#i', urldecode($_SERVER['REQUEST_URI']))) {
    http_response_code(403);
    exit;
}
return false;
