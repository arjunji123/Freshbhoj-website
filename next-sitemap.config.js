module.exports = {
    siteUrl: 'https://freshbhoj.com',
    generateRobotsTxt: true,
    robotsTxtOptions: { additionalSitemaps: ['https://freshbhoj.com/server-sitemap.xml'] },
    // Signed-in areas and auth flows are not for search engines.
    exclude: ['/server-sitemap.xml', '/admin', '/admin/*', '/orders', '/favourites', '/following', '/wallet', '/profile', '/signin', '/signup', '/signup/*'],
}
