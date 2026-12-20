// CloudFront Function majra-spa-rewrite (cloudfront-js-2.0), viewer request,
// attached to the Default (*) behavior only.
// React Router paths such as /educator-home have no file extension, so serve
// index.html for them and let the app route on the client. Real files
// (/assets/app.js, /favicon.svg) pass through unchanged. /api never reaches
// this function because it has its own cache behavior.
function handler(event) {
    var request = event.request;
    var uri = request.uri;
    var lastSegment = uri.substring(uri.lastIndexOf('/') + 1);
    if (lastSegment.indexOf('.') === -1) {
        request.uri = '/index.html';
    }
    return request;
}
