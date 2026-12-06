<script>
	export default {
		onLaunch: function() {
			// 清理旧版本缓存（之前会把上次导入的文件保存在本地）
			try {
				uni.removeStorageSync('ds-edge:last-file')
			} catch (e) {}
			console.log('App Launch')
		},
		onShow: function() {
			console.log('App Show')
		},
		onHide: function() {
			console.log('App Hide')
		}
	}
</script>

<style>
	/*每个页面公共css */
	page {
		background-color: #0d1117;
		color: #e6edf3;
		font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
	}

	/* #ifdef H5 */
	html,
	body {
		background-color: #0d1117;
	}
	/* #endif */
</style>
