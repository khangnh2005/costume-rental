const express = require('express');
const router = express.Router();
const userController = require('../../controllers/admin/user.controller');

// [GET] /admin/users
router.get('/', userController.index);

// [POST] /admin/users/create
router.post('/create', userController.createPost);

// [GET] /admin/users/detail/:id
router.get('/detail/:id', userController.detail);

// [PATCH] /admin/users/edit/:id
router.patch('/edit/:id', userController.editPatch);

// [PATCH] /admin/users/change-status/:id
router.patch('/change-status/:id', userController.changeStatus);

// [PATCH] /admin/users/delete/:id
router.patch('/delete/:id', userController.deleteItem);

module.exports = router;
