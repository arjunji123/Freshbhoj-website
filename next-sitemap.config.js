module.exports = {
    siteUrl: 'https://freshbhoj.com',
    generateRobotsTxt: true,
    // Signed-in areas and auth flows are not for search engines.
    exclude: ['/admin', '/admin/*', '/explore', '/feed', '/my-fit', '/orders', '/favourites', '/following', '/wallet', '/profile', '/signin', '/signup', '/signup/*'],
}
